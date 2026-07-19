'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

function parseTimeToSeconds(input) {
  const parts = String(input).split(':').map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

module.exports = {
  name: 'seek',
  aliases: [],
  description: 'Tua tới vị trí "giây" hoặc "mm:ss" trong bài đang phát',
  category: 'music',
  usage: '<giây hoặc mm:ss>',

  slashData: new SlashCommandBuilder()
    .setName('seek')
    .setDescription('Tua tới một vị trí trong bài đang phát')
    .addStringOption((option) =>
      option.setName('time').setDescription('Thời điểm, ví dụ 90 hoặc 1:30').setRequired(true)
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

    const raw = ctx.isSlash ? ctx.getString(0, 'time') : ctx.getString(0);
    const seconds = parseTimeToSeconds(raw);
    if (seconds === null || seconds < 0) {
      await ctx.reply(buildErrorEmbed('Thời điểm không hợp lệ. Ví dụ: `Dseek 90` hoặc `Dseek 1:30`.', ctx.client));
      return;
    }

    await player.seekTo(seconds);
    await ctx.reply(buildEmbed({ description: `⏩ Đã tua tới **${raw}**.`, client: ctx.client }));
  },
};
