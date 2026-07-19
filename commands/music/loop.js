'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');
const { setLoopMode } = require('../../database/db');

const VALID_MODES = ['off', 'song', 'queue'];

function label(mode) {
  if (mode === 'song') return '🔂 Lặp 1 bài';
  if (mode === 'queue') return '🔁 Lặp cả hàng chờ';
  return '➡️ Tắt lặp lại';
}

module.exports = {
  name: 'loop',
  aliases: ['repeat'],
  description: 'Đặt chế độ lặp lại: off, song, queue',
  category: 'music',
  usage: '<off|song|queue>',

  slashData: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Đặt chế độ lặp lại')
    .addStringOption((option) =>
      option
        .setName('mode')
        .setDescription('Chế độ lặp')
        .setRequired(true)
        .addChoices(
          { name: 'Tắt', value: 'off' },
          { name: 'Lặp 1 bài', value: 'song' },
          { name: 'Lặp cả hàng chờ', value: 'queue' }
        )
    ),

  async execute(ctx) {
    const check = ensureSameVoiceChannel(ctx);
    if (!check.ok) {
      await ctx.reply(buildErrorEmbed(check.message, ctx.client));
      return;
    }

    const player = Player.get(ctx.guild.id);
    if (!player) {
      await ctx.reply(buildErrorEmbed('Bot hiện không phát nhạc trong server này.', ctx.client));
      return;
    }

    const modeRaw = ctx.isSlash ? ctx.getString(0, 'mode') : ctx.getString(0);
    const mode = String(modeRaw || '').toLowerCase();

    if (!VALID_MODES.includes(mode)) {
      await ctx.reply(buildErrorEmbed('Chế độ lặp không hợp lệ. Dùng: `off`, `song`, hoặc `queue`.', ctx.client));
      return;
    }

    player.queue.loopMode = mode;
    setLoopMode(ctx.guild.id, mode);

    await ctx.reply(buildEmbed({ description: `${label(mode)}`, client: ctx.client }));
  },
};
