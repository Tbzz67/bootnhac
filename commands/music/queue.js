'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

const PAGE_SIZE = 10;

module.exports = {
  name: 'queue',
  aliases: ['q'],
  description: 'Xem danh sách hàng chờ hiện tại',
  category: 'music',
  usage: '[trang]',

  slashData: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Xem danh sách hàng chờ hiện tại')
    .addIntegerOption((option) =>
      option.setName('page').setDescription('Số trang muốn xem').setRequired(false)
    ),

  async execute(ctx) {
    const player = Player.get(ctx.guild.id);
    if (!player || player.queue.isEmpty()) {
      await ctx.reply(buildErrorEmbed('Hàng chờ hiện đang trống.', ctx.client));
      return;
    }

    const pageInput = ctx.isSlash ? ctx.getInteger(0, 'page') : ctx.getInteger(0);
    const totalPages = Math.max(1, Math.ceil(player.queue.tracks.length / PAGE_SIZE));
    const page = Math.min(Math.max(pageInput || 1, 1), totalPages);
    const start = (page - 1) * PAGE_SIZE;
    const pageItems = player.queue.tracks.slice(start, start + PAGE_SIZE);

    const lines = pageItems.map(
      (track, i) => `**${start + i + 1}.** ${track.title} \`[${track.durationFormatted}]\` — yêu cầu bởi ${track.requestedByTag}`
    );

    const currentLine = player.queue.currentTrack
      ? `🎵 **Đang phát:** ${player.queue.currentTrack.title} \`[${player.queue.currentTrack.durationFormatted}]\`\n\n`
      : '';

    const embed = buildEmbed({
      title: `📜 Hàng chờ (${player.queue.tracks.length} bài) — Trang ${page}/${totalPages}`,
      description: `${currentLine}${lines.join('\n') || 'Không có bài nào trong hàng chờ.'}`,
      client: ctx.client,
    });

    await ctx.reply(embed);
  },
};
