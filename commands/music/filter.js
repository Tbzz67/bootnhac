'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');
const { isValidFilter, FILTER_NAMES } = require('../../music/filters');

module.exports = {
  name: 'filter',
  aliases: ['fx'],
  description: 'Bật/tắt bộ lọc âm thanh (bassboost, nightcore, vaporwave, karaoke, treble, 8d)',
  category: 'music',
  usage: `<${FILTER_NAMES.join('|')}|clear>`,

  slashData: new SlashCommandBuilder()
    .setName('filter')
    .setDescription('Bật/tắt bộ lọc âm thanh')
    .addStringOption((option) =>
      option
        .setName('name')
        .setDescription('Tên bộ lọc, hoặc "clear" để xóa hết')
        .setRequired(true)
    ),

  async execute(ctx) {
    const check = ensureSameVoiceChannel(ctx);
    if (!check.ok) {
      await ctx.reply(buildErrorEmbed(check.message, ctx.client));
      return;
    }

    const player = Player.get(ctx.guild.id);
    if (!player || !player.queue.currentTrack) {
      await ctx.reply(buildErrorEmbed('Hiện không có bài hát nào đang phát.', ctx.client));
      return;
    }

    const nameRaw = ctx.isSlash ? ctx.getString(0, 'name') : ctx.getString(0);
    const name = String(nameRaw || '').toLowerCase();

    if (!name) {
      await ctx.reply(
        buildErrorEmbed(`Bạn cần nhập tên bộ lọc. Các bộ lọc hỗ trợ: ${FILTER_NAMES.join(', ')}, hoặc \`clear\`.`, ctx.client)
      );
      return;
    }

    if (name === 'clear') {
      player.queue.activeFilters.clear();
      await player.reapplyFilters();
      await ctx.reply(buildEmbed({ description: '🧹 Đã xóa toàn bộ bộ lọc âm thanh.', client: ctx.client }));
      return;
    }

    if (!isValidFilter(name)) {
      await ctx.reply(
        buildErrorEmbed(`Bộ lọc không hợp lệ. Các bộ lọc hỗ trợ: ${FILTER_NAMES.join(', ')}.`, ctx.client)
      );
      return;
    }

    let statusText;
    if (player.queue.activeFilters.has(name)) {
      player.queue.activeFilters.delete(name);
      statusText = `➡️ Đã tắt bộ lọc **${name}**.`;
    } else {
      player.queue.activeFilters.add(name);
      statusText = `✅ Đã bật bộ lọc **${name}**.`;
    }

    await player.reapplyFilters();
    await ctx.reply(buildEmbed({ description: statusText, client: ctx.client }));
  },
};
