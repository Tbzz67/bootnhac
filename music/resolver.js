'use strict';

const play = require('play-dl');
const logger = require('../utils/logger');

class ResolveError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ResolveError';
  }
}

function formatDuration(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return 'LIVE';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const pad = (n) => String(n).padStart(2, '0');

  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${minutes}:${pad(seconds)}`;
}

function toTrack(videoInfo, requestedBy) {
  const durationSec = videoInfo.durationInSec || 0;
  return {
    title: videoInfo.title || 'Không rõ tên bài hát',
    url: videoInfo.url,
    durationSec,
    durationFormatted: formatDuration(durationSec),
    thumbnail: videoInfo.thumbnails?.[videoInfo.thumbnails.length - 1]?.url || null,
    isLive: Boolean(videoInfo.live),
    requestedById: requestedBy.id,
    requestedByTag: requestedBy.tag,
  };
}

function translateError(err) {
  const msg = (err?.message || '').toLowerCase();

  if (msg.includes('private')) {
    return new ResolveError('Video này ở chế độ riêng tư (private), bot không thể phát.');
  }
  if (msg.includes('age') || msg.includes('sign in to confirm your age')) {
    return new ResolveError('Video này bị giới hạn độ tuổi nên bot không thể phát.');
  }
  if (msg.includes('unavailable') || msg.includes('removed') || msg.includes('not found')) {
    return new ResolveError('Video này đã bị xóa hoặc không còn tồn tại.');
  }
  if (msg.includes('timeout') || msg.includes('econnreset') || msg.includes('network')) {
    return new ResolveError('Kết nối đến YouTube bị gián đoạn (timeout/mất mạng), hãy thử lại.');
  }
  if (msg.includes('live')) {
    return new ResolveError('Bot hiện chưa hỗ trợ phát video đang livestream.');
  }

  logger.error('Lỗi không xác định khi resolve từ YouTube', err);
  return new ResolveError('Không thể xử lý link/từ khóa này, vui lòng thử lại sau.');
}

async function resolveVideo(url, requestedBy) {
  try {
    const info = await play.video_basic_info(url);
    if (info.video_details.live) {
      throw new Error('live stream not supported');
    }
    return [toTrack(info.video_details, requestedBy)];
  } catch (err) {
    throw translateError(err);
  }
}

async function resolvePlaylist(url, requestedBy, limit = 200) {
  try {
    const playlist = await play.playlist_info(url, { incomplete: true });
    const videos = await playlist.all_videos();
    return videos.slice(0, limit).map((v) => toTrack(v, requestedBy));
  } catch (err) {
    throw translateError(err);
  }
}

async function resolveSearch(query, requestedBy) {
  try {
    const results = await play.search(query, { limit: 1, source: { youtube: 'video' } });
    if (!results || results.length === 0) {
      throw new ResolveError(`Không tìm thấy kết quả nào cho từ khóa "${query}".`);
    }
    return [toTrack(results[0], requestedBy)];
  } catch (err) {
    if (err instanceof ResolveError) throw err;
    throw translateError(err);
  }
}

async function resolveQuery(query, requestedBy) {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new ResolveError('Bạn chưa nhập tên bài hát hoặc link YouTube.');
  }

  const type = await play.validate(trimmed);

  switch (type) {
    case 'yt_video':
      return { tracks: await resolveVideo(trimmed, requestedBy), isPlaylist: false };
    case 'yt_playlist':
      return { tracks: await resolvePlaylist(trimmed, requestedBy), isPlaylist: true };
    case 'search':
      return { tracks: await resolveSearch(trimmed, requestedBy), isPlaylist: false };
    default:
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        throw new ResolveError(
          'Link không hợp lệ hoặc không được hỗ trợ. Bot chỉ hỗ trợ link video/playlist YouTube.'
        );
      }
      return { tracks: await resolveSearch(trimmed, requestedBy), isPlaylist: false };
  }
}

module.exports = {
  ResolveError,
  formatDuration,
  resolveQuery,
  resolveVideo,
  resolvePlaylist,
  resolveSearch,
};
