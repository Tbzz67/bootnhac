'use strict';

const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  entersState,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  StreamType,
} = require('@discordjs/voice');
const play = require('play-dl');
const { FFmpeg } = require('prism-media');
const ffmpegStaticPath = require('ffmpeg-static');

const Queue = require('./queue');
const { buildFilterChain } = require('./filters');
const { formatDuration } = require('./resolver');
const { config } = require('../config/config');
const logger = require('../utils/logger');
const { buildEmbed, buildErrorEmbed } = require('../utils/embeds');

// prism-media tu doc bien moi truong FFMPEG_PATH de biet duong dan binary ffmpeg.
// Gan gia tri tu goi ffmpeg-static de dam bao luon dung dung ban ffmpeg di kem project,
// khong phu thuoc ffmpeg co san tren host pikamc.vn hay khong.
if (ffmpegStaticPath) {
  process.env.FFMPEG_PATH = ffmpegStaticPath;
}

/** Chuyen ma loop mode noi bo thanh nhan hien thi tieng Viet cho embed. */
function loopModeLabel(mode) {
  if (mode === 'song') return '🔂 Lặp 1 bài';
  if (mode === 'queue') return '🔁 Lặp cả hàng chờ';
  return '➡️ Tắt';
}

/**
 * Player la lop trung gian duy nhat thao tac voi @discordjs/voice cho 1 guild.
 * Moi guild chi co DUNG 1 instance Player, quan ly qua registry tinh Player.players.
 * Player nam giu Queue tuong ung va chiu trach nhiem: ket noi voice, tao/huy audio
 * resource, xu ly filter, seek, tu dong chuyen bai, reconnect, va auto-leave khi idle.
 */
class Player {
  /** @type {Map<string, Player>} */
  static players = new Map();

  /** Lay Player dang ton tai cua 1 guild, null neu chua co. */
  static get(guildId) {
    return Player.players.get(guildId) || null;
  }

  /** Lay Player hien co hoac tao moi neu guild chua co Player nao. */
  static getOrCreate(guild, textChannel) {
    let player = Player.players.get(guild.id);
    if (!player) {
      player = new Player(guild, textChannel);
      Player.players.set(guild.id, player);
    }
    return player;
  }

  constructor(guild, textChannel) {
    this.guild = guild;
    this.textChannel = textChannel;

    this.queue = new Queue(guild.id);
    this.queue.maxQueueSize = config.maxQueueSize;
    this.queue.textChannelId = textChannel.id;

    this.connection = null;
    this.audioPlayer = createAudioPlayer();
    this.currentFfmpegProcess = null;
    this.currentResource = null;
    this.playbackStartedAt = null;

    this._progressInterval = null;
    // Co dung de bao Idle listener BO QUA 1 lan xu ly _handleTrackEnd, dung khi
    // chinh Player chu dong dung audio de tu phat lai (seek/skipto/previous/stop/filter)
    this._suppressNextIdleHandler = false;

    this._registerPlayerEvents();
  }

  /**
   * Ket noi bot vao 1 voice channel. Neu da ket noi roi thi bo qua.
   * @param {import('discord.js').VoiceBasedChannel} voiceChannel
   */
  async connect(voiceChannel) {
    if (this.connection) return;

    this.queue.voiceChannelId = voiceChannel.id;
    this.connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: this.guild.id,
      adapterCreator: this.guild.voiceAdapterCreator,
      selfDeaf: true,
    });

    this.connection.subscribe(this.audioPlayer);
    this._registerConnectionEvents();

    try {
      await entersState(this.connection, VoiceConnectionStatus.Ready, 15_000);
    } catch (err) {
      this.destroy();
      throw new Error('Không thể kết nối vào kênh thoại (hết thời gian chờ), vui lòng thử lại.');
    }

    this._startIdleTimer();
  }

  _registerConnectionEvents() {
    this.connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        // Phan biet mat mang tam thoi (Discord se tu dong noi lai) voi bi kick/roi han.
        await Promise.race([
          entersState(this.connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(this.connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
        logger.warn(`[${this.guild.name}] Mất kết nối voice tạm thời, đang tự động kết nối lại...`);
      } catch {
        logger.warn(`[${this.guild.name}] Mất kết nối voice vĩnh viễn, dọn dẹp player.`);
        this.destroy();
      }
    });

    this.connection.on('error', (err) => {
      logger.error(`[${this.guild.name}] Lỗi voice connection`, err);
    });
  }

  _registerPlayerEvents() {
    this.audioPlayer.on(AudioPlayerStatus.Idle, () => {
      this._cleanupFfmpeg();

      if (this._suppressNextIdleHandler) {
        this._suppressNextIdleHandler = false;
        return;
      }

      this._handleTrackEnd().catch((err) => {
        logger.error(`[${this.guild.name}] Lỗi khi xử lý kết thúc bài hát`, err);
      });
    });

    this.audioPlayer.on('error', (err) => {
      logger.error(
        `[${this.guild.name}] Lỗi AudioPlayer khi phát "${this.queue.currentTrack?.title}"`,
        err
      );
      this._cleanupFfmpeg();
      this._sendError(
        `Đã xảy ra lỗi khi phát **${this.queue.currentTrack?.title || 'bài hát'}**, đang chuyển sang bài tiếp theo.`
      );
      this._handleTrackEnd().catch((e) => logger.error('Lỗi xử lý sau lỗi AudioPlayer', e));
    });
  }

  /**
   * Duoc goi khi 1 bai KET THUC TU NHIEN (khong phai do lenh nguoi dung chu dong seek/skipto).
   * Tinh bai tiep theo qua Queue.advance(), hoac tim bai lien quan neu autoplay dang bat.
   */
  async _handleTrackEnd() {
    logger.music(`[${this.guild.name}] Song End: ${this.queue.currentTrack?.title || '(không có)'}`);

    const next = this.queue.advance();
    if (next) {
      await this.playCurrent();
      return;
    }

    if (this.queue.autoplay) {
      const relatedTrack = await this._findRelatedTrack();
      if (relatedTrack) {
        this.queue.tracks.push(relatedTrack);
        this.queue.advance();
        await this.playCurrent();
        return;
      }
      logger.warn(`[${this.guild.name}] Autoplay bật nhưng không tìm được bài liên quan phù hợp.`);
    }

    this._startIdleTimer();
  }

  /**
   * Tim 1 bai hat lien quan den bai vua phat xong, dung cho che do autoplay.
   * Bo qua cac video da nam trong history de tranh lap lai.
   */
  async _findRelatedTrack() {
    const lastTrack = this.queue.history[this.queue.history.length - 1];
    if (!lastTrack) return null;

    try {
      const info = await play.video_info(lastTrack.url);
      const relatedIds = (info.related_videos || []).slice(0, 5);

      for (const videoId of relatedIds) {
        const alreadyPlayed = this.queue.history.some((t) => t.url.includes(videoId));
        if (alreadyPlayed) continue;

        const relatedUrl = `https://www.youtube.com/watch?v=${videoId}`;
        const relatedInfo = await play.video_basic_info(relatedUrl);
        if (relatedInfo.video_details.live) continue;

        const durationSec = relatedInfo.video_details.durationInSec || 0;
        return {
          title: relatedInfo.video_details.title || 'Không rõ tên bài hát',
          url: relatedInfo.video_details.url,
          durationSec,
          durationFormatted: formatDuration(durationSec),
          thumbnail: relatedInfo.video_details.thumbnails?.slice(-1)[0]?.url || null,
          isLive: false,
          requestedById: this.guild.client.user.id,
          requestedByTag: 'Autoplay',
        };
      }
    } catch (err) {
      logger.warn(`[${this.guild.name}] Không thể tìm bài autoplay: ${err.message}`);
    }
    return null;
  }

  /**
   * Phat bai dang duoc tro toi boi this.queue.currentTrack, bat dau tu giay "seekSeconds".
   * Day la ham DUY NHAT tao audio resource, dung chung cho: phat bai moi, seek, doi filter.
   * @param {number} [seekSeconds=0]
   */
  async playCurrent(seekSeconds = 0) {
    this._clearIdleTimer();
    const track = this.queue.currentTrack;
    if (!track) {
      this._startIdleTimer();
      return;
    }

    this._cleanupFfmpeg();

    try {
      const streamData = await play.stream(
        track.url,
        seekSeconds > 0 ? { seek: seekSeconds } : {}
      );

      const filterChain = buildFilterChain(this.queue.activeFilters, this.queue.speed);
      const ffmpegArgs = [
        '-analyzeduration', '0',
        '-loglevel', '0',
        '-i', '-',
        '-f', 's16le',
        '-ar', '48000',
        '-ac', '2',
      ];
      if (filterChain) ffmpegArgs.push('-af', filterChain);

      const ffmpegProcess = new FFmpeg({ args: ffmpegArgs });
      ffmpegProcess.on('error', (err) => {
        logger.error(`[${this.guild.name}] Lỗi tiến trình FFmpeg`, err);
      });
      this.currentFfmpegProcess = ffmpegProcess;

      const pcmStream = streamData.stream.pipe(ffmpegProcess);
      pcmStream.on('error', (err) => {
        if (err?.code !== 'ERR_STREAM_PREMATURE_CLOSE') {
          logger.error(`[${this.guild.name}] Lỗi luồng PCM`, err);
        }
      });

      const resource = createAudioResource(pcmStream, {
        inputType: StreamType.Raw,
        inlineVolume: true,
        metadata: track,
      });
      resource.volume.setVolume(Math.max(0, this.queue.volume) / 100);
      this.currentResource = resource;

      this.playbackStartedAt = Date.now() - seekSeconds * 1000;
      this.queue.playbackPositionSec = seekSeconds;
      this._startProgressTracking();

      this.audioPlayer.play(resource);
      logger.music(`[${this.guild.name}] Song Start: ${track.title} (yêu cầu bởi ${track.requestedByTag})`);
      this._sendNowPlayingEmbed(track);
    } catch (err) {
      logger.error(`[${this.guild.name}] Không thể phát "${track.title}"`, err);
      this._sendError(`Không thể phát **${track.title}**, đang bỏ qua bài này.`);

      const next = this.queue.advance();
      if (next) {
        await this.playCurrent();
      } else {
        this._startIdleTimer();
      }
    }
  }

  /** Chuyen sang bai tiep theo trong hang cho (theo dung luong loop/autoplay binh thuong). */
  skip() {
    if (!this.queue.currentTrack) return false;
    this.audioPlayer.stop(true);
    return true;
  }

  /** Nhay thang toi bai o vi tri "position" (1-based) trong hang cho. */
  async skipTo(position) {
    const track = this.queue.jumpTo(position);
    if (!track) return false;
    this._suppressNextIdleHandler = true;
    this.audioPlayer.stop(true);
    await this.playCurrent();
    return true;
  }

  /** Quay lai bai truoc do trong history. */
  async previous() {
    const track = this.queue.previous();
    if (!track) return false;
    this._suppressNextIdleHandler = true;
    this.audioPlayer.stop(true);
    await this.playCurrent();
    return true;
  }

  /** Dung han va xoa toan bo hang cho, khong tu dong phat bai ke tiep. */
  stop() {
    this._suppressNextIdleHandler = true;
    this.queue.clear();
    this.queue.currentTrack = null;
    this.audioPlayer.stop(true);
    this._cleanupFfmpeg();
    this._startIdleTimer();
  }

  /** Tam dung phat nhac, giu nguyen vi tri. @returns {boolean} true neu thanh cong */
  pause() {
    if (this.audioPlayer.state.status !== AudioPlayerStatus.Playing) return false;
    return this.audioPlayer.pause(true);
  }

  /** Tiep tuc phat nhac dang bi tam dung. @returns {boolean} true neu thanh cong */
  resume() {
    if (this.audioPlayer.state.status !== AudioPlayerStatus.Paused) return false;
    return this.audioPlayer.unpause();
  }

  /**
   * Tua toi vi tri "seconds" trong bai dang phat. Gia tri se duoc gioi han
   * trong khoang [0, thoi luong bai hat].
   * @param {number} seconds
   */
  async seekTo(seconds) {
    const track = this.queue.currentTrack;
    if (!track) return false;

    const maxDuration = track.durationSec > 0 ? track.durationSec : seconds;
    const clamped = Math.max(0, Math.min(seconds, maxDuration));

    this._suppressNextIdleHandler = true;
    this.audioPlayer.stop(true);
    await this.playCurrent(clamped);
    return true;
  }

  /** Tua lui "deltaSeconds" giay so voi vi tri hien tai (mac dinh 10 giay). */
  async rewind(deltaSeconds = 10) {
    const target = Math.max(0, this.queue.playbackPositionSec - deltaSeconds);
    return this.seekTo(target);
  }

  /** Tua toi "deltaSeconds" giay so voi vi tri hien tai (mac dinh 10 giay). */
  async forward(deltaSeconds = 10) {
    const target = this.queue.playbackPositionSec + deltaSeconds;
    return this.seekTo(target);
  }

  /**
   * Ap dung lai bo loc/filter hien tai bang cach tao lai audio resource
   * ngay tai vi tri dang phat, khong lam gian doan trai nghiem nguoi nghe qua lau.
   */
  async reapplyFilters() {
    if (!this.queue.currentTrack) return false;
    const position = this.queue.playbackPositionSec;
    this._suppressNextIdleHandler = true;
    this.audioPlayer.stop(true);
    await this.playCurrent(position);
    return true;
  }

  /**
   * Chinh am luong (0-200). Ap dung ngay lap tuc len resource dang phat neu co.
   * @param {number} volume
   */
  setVolume(volume) {
    const clamped = Math.max(0, Math.min(200, Math.round(volume)));
    this.queue.volume = clamped;
    if (this.currentResource) {
      this.currentResource.volume.setVolume(clamped / 100);
    }
    return clamped;
  }

  _startProgressTracking() {
    this._clearProgressInterval();
    this._progressInterval = setInterval(() => {
      if (!this.playbackStartedAt) return;
      this.queue.playbackPositionSec = Math.floor((Date.now() - this.playbackStartedAt) / 1000);
    }, 1000);
  }

  _clearProgressInterval() {
    if (this._progressInterval) {
      clearInterval(this._progressInterval);
      this._progressInterval = null;
    }
  }

  _cleanupFfmpeg() {
    this._clearProgressInterval();
    if (this.currentFfmpegProcess) {
      this.currentFfmpegProcess.destroy();
      this.currentFfmpegProcess = null;
    }
    this.currentResource = null;
  }

  /** Bat dau dem nguoc tu dong roi voice sau config.idleTimeoutMs khong hoat dong. */
  _startIdleTimer() {
    this._clearIdleTimer();
    this.queue.idleTimer = setTimeout(() => {
      logger.info(`[${this.guild.name}] Tự động rời kênh thoại do không hoạt động.`);
      this._sendInfo('⏹️ Bot đã tự động rời kênh thoại do không phát nhạc trong một thời gian.');
      this.destroy();
    }, config.idleTimeoutMs);
  }

  _clearIdleTimer() {
    if (this.queue.idleTimer) {
      clearTimeout(this.queue.idleTimer);
      this.queue.idleTimer = null;
    }
  }

  _sendNowPlayingEmbed(track) {
    const embed = buildEmbed({
      title: `🎵 Đang phát: ${track.title}`,
      thumbnail: track.thumbnail,
      client: this.guild.client,
      fields: [
        { name: 'Yêu cầu bởi', value: track.requestedByTag, inline: true },
        { name: 'Thời lượng', value: track.durationFormatted, inline: true },
        { name: 'Âm lượng', value: `${this.queue.volume}%`, inline: true },
        { name: 'Số bài trong hàng chờ', value: String(this.queue.tracks.length), inline: true },
        { name: 'Chế độ lặp', value: loopModeLabel(this.queue.loopMode), inline: true },
      ],
    });
    this.textChannel.send({ embeds: [embed] }).catch((err) => {
      logger.warn(`[${this.guild.name}] Không thể gửi embed Now Playing: ${err.message}`);
    });
  }

  _sendError(message) {
    this.textChannel
      .send({ embeds: [buildErrorEmbed(message, this.guild.client)] })
      .catch((err) => logger.warn(`[${this.guild.name}] Không thể gửi embed lỗi: ${err.message}`));
  }

  _sendInfo(message) {
    this.textChannel
      .send({ embeds: [buildEmbed({ description: message, client: this.guild.client })] })
      .catch((err) => logger.warn(`[${this.guild.name}] Không thể gửi embed thông tin: ${err.message}`));
  }

  /** Don dep toan bo tai nguyen: timer, tien trinh ffmpeg, ket noi voice, va tu xoa khoi registry. */
  destroy() {
    this._clearIdleTimer();
    this._cleanupFfmpeg();

    try {
      this.audioPlayer.stop(true);
    } catch (err) {
      logger.debug(`Bỏ qua lỗi khi dừng AudioPlayer lúc destroy: ${err.message}`);
    }

    if (this.connection) {
      try {
        this.connection.destroy();
      } catch (err) {
        logger.debug(`Bỏ qua lỗi khi hủy voice connection lúc destroy: ${err.message}`);
      }
      this.connection = null;
    }

    Player.players.delete(this.guild.id);
  }
}

module.exports = Player;
