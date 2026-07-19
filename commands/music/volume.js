'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');
const { setVolume } = require('../../database/db');

module.exports = {
  name: 'volume',
  aliases: ['vol'],
  description: 'Xem hoặc chỉnh âm lượng (0-200)',
  category: 'music',
  usage: '[0-200]',

  slashData: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Xem hoặc chỉnh âm lượng (0-200)')
    .addIntegerOption((option) =>
      option.setName('level').setDescription('Mức âm lượng từ 0 đến 200').setRequired(false)
    ),

  async execute(ctx) {
    const player = Player.get(ctx.guild.id);
    if (!player) {
      await ctx.reply(buildErrorEmbed('Bot hiện không phát nhạc trong server này.', ctx.client));
      return;
    }

    const level = ctx.isSlash ? ctx.getInteger(0, 'level') : ctx.getInteger(0);

    if (level === null) {
      await ctx.reply(buildEmbed({ description: `🔊 Âm lượng hiện tại: **${player.queue.volume}%**`, client: ctx.client }));
      return;
    }

    const check = ensureSameVoiceChannel(ctx);
    if (!check.ok) {
      await ctx.reply(buildErrorEmbed(check.message, ctx.client));
      return;
    }

    if (level < 0 || level > 200) {
      await ctx.reply(buildErrorEmbed('Âm lượng phải nằm trong khoảng từ 0 đến 200.', ctx.client));
      return;
    }

    const clamped = player.setVolume(level);
    setVolume(ctx.guild.id, clamped);

    await ctx.reply(buildEmbed({ description: `🔊 Đã đặt âm lượng thành **${clamped}%**.`, client: ctx.client }));
  },
};
