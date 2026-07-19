'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'previous',
  aliases: ['prev', 'back'],
  description: 'Quay lại bài hát đã phát trước đó',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('previous').setDescription('Quay lại bài hát đã phát trước đó'),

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

    const ok = await player.previous();
    if (!ok) {
      await ctx.reply(buildErrorEmbed('Không có bài hát nào trước đó trong lịch sử.', ctx.client));
      return;
    }

    await ctx.reply(buildEmbed({ description: '⏮️ Đang quay lại bài hát trước đó...', client: ctx.client }));
  },
};
