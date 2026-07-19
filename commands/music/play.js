'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { resolveQuery, ResolveError } = require('../../music/resolver');
const {
  ensureUserInVoice,
  ensureBotVoicePermissions,
  getBotVoiceChannel,
} = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');
const { getGuildSettings } = require('../../database/db');
const logger = require('../../utils/logger');

module.exports = {
  name: 'play',
  aliases: ['p'],
  description: 'Phát một bài hát hoặc playlist từ YouTube (link hoặc từ khóa tìm kiếm)',
  category: 'music',
  usage: '<tên bài hát hoặc link YouTube>',

  slashData: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Phát một bài hát hoặc playlist từ YouTube')
    .addStringOption((option) =>
      option
        .setName('query')
        .setDescription('Tên bài hát hoặc link YouTube (video/playlist)')
        .setRequired(true)
    ),

  async execute(ctx) {
    const query = ctx.isSlash ? ctx.getString(0, 'query') : ctx.getRemainder(0);

    if (!query) {
      await ctx.reply(
        buildErrorEmbed(
          'Bạn cần nhập tên bài hát hoặc link YouTube.\nVí dụ: `Dplay Shape Of You`',
          ctx.client
        )
      );
      return;
    }

    const voiceCheck = ensureUserInVoice(ctx);
    if (!voiceCheck.ok) {
      await ctx.reply(buildErrorEmbed(voiceCheck.message, ctx.client));
      return;
    }

    const botChannel = getBotVoiceChannel(ctx.guild);
    if (botChannel && botChannel.id !== ctx.voiceChannel.id) {
      await ctx.reply(
        buildErrorEmbed(
          `❌ Bot hiện đang phát nhạc ở kênh **${botChannel.name}**, hãy vào kênh đó để thêm bài hát.`,
          ctx.client
        )
      );
      return;
    }

    const permCheck = ensureBotVoicePermissions(ctx.voiceChannel);
    if (!permCheck.ok) {
      await ctx.reply(buildErrorEmbed(permCheck.message, ctx.client));
      return;
    }

    await ctx.deferReply();

    let resolveResult;
    try {
      resolveResult = await resolveQuery(query, ctx.user);
    } catch (err) {
      const message =
        err instanceof ResolveError
          ? err.message
          : 'Không thể xử lý yêu cầu này, vui lòng thử lại sau.';
      if (!(err instanceof ResolveError)) {
        logger.error('Lỗi không mong muốn khi resolve query cho lệnh play', err);
      }
      await ctx.reply(buildErrorEmbed(message, ctx.client));
      return;
    }

    const { tracks, isPlaylist } = resolveResult;
    if (tracks.length === 0) {
      await ctx.reply(buildErrorEmbed('Không tìm thấy bài hát nào phù hợp.', ctx.client));
      return;
    }

    const player = Player.getOrCreate(ctx.guild, ctx.channel);

    if (player.queue.isEmpty()) {
      const settings = getGuildSettings(ctx.guild.id);
      player.queue.volume = settings.volume;
      player.queue.loopMode = settings.loop_mode;
      player.queue.autoplay = Boolean(settings.autoplay);
    }

    if (!player.connection) {
      try {
        await player.connect(ctx.voiceChannel);
      } catch (err) {
        await ctx.reply(buildErrorEmbed(err.message, ctx.client));
        return;
      }
    }

    const wasIdle = !player.queue.currentTrack;
    const { added, skipped } = player.queue.addTracks(tracks);

    if (added === 0) {
      await ctx.reply(
        buildErrorEmbed('Hàng chờ đã đầy, không thể thêm bài hát nào nữa.', ctx.client)
      );
      return;
    }

    if (wasIdle) {
      player.queue.currentTrack = player.queue.tracks.shift();
    }

    let ackEmbed;
    if (isPlaylist) {
      ackEmbed = buildEmbed({
        title: '✅ Đã thêm playlist vào hàng chờ',
        description: `Đã thêm **${added}** bài hát${
          skipped > 0 ? ` (bỏ qua ${skipped} bài do hàng chờ đã đầy)` : ''
        }.`,
        client: ctx.client,
      });
    } else if (wasIdle) {
      ackEmbed = buildEmbed({
        title: '▶️ Bắt đầu phát',
        description: `**${tracks[0].title}**`,
        thumbnail: tracks[0].thumbnail,
        client: ctx.client,
      });
    } else {
      ackEmbed = buildEmbed({
        title: '✅ Đã thêm vào hàng chờ',
        description: `**${tracks[0].title}**\nVị trí trong hàng chờ: #${player.queue.tracks.length}`,
        thumbnail: tracks[0].thumbnail,
        client: ctx.client,
      });
    }

    await ctx.reply(ackEmbed);

    if (wasIdle) {
      await player.playCurrent();
    }
  },
};
