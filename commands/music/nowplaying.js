'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');
const { formatDuration } = require('../../music/resolver');

function loopModeLabel(mode) {
  if (mode === 'song') return '🔂 Lặp 1 bài';
  if (mode === 'queue') return '🔁 Lặp cả hàng chờ';
  return '➡️ Tắt';
}

module.exports = {
  name: 'nowplaying',
  aliases: ['np'],
  description: 'Xem thông tin bài hát đang phát',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('nowplaying').setDescription('Xem thông tin bài hát đang phát'),

  async execute(ctx) {
    const player = Player.get(ctx.guild.id);
    if (!player || !player.queue.currentTrack) {
      await ctx.reply(buildErrorEmbed('Hiện không có bài hát nào đang phát.', ctx.client));
      return;
    }

    const track = player.queue.currentTrack;
    const position = formatDuration(player.queue.playbackPositionSec);

    const embed = buildEmbed({
      title: `🎵 Đang phát: ${track.title}`,
      thumbnail: track.thumbnail,
      client: ctx.client,
      fields: [
        { name: 'Vị trí', value: `${position} / ${track.durationFormatted}`, inline: true },
        { name: 'Âm lượng', value: `${player.queue.volume}%`, inline: true },
        { name: 'Chế độ lặp', value: loopModeLabel(player.queue.loopMode), inline: true },
        { name: 'Yêu cầu bởi', value: track.requestedByTag, inline: true },
        {
          name: 'Bộ lọc đang bật',
          value: player.queue.activeFilters.size > 0 ? [...player.queue.activeFilters].join(', ') : 'Không có',
          inline: true,
        },
      ],
    });

    await ctx.reply(embed);
  },
};
