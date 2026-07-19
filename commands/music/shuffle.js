'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'shuffle',
  aliases: ['mix'],
  description: 'Xáo trộn ngẫu nhiên thứ tự hàng chờ',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('shuffle').setDescription('Xáo trộn ngẫu nhiên thứ tự hàng chờ'),

  async execute(ctx) {
    const check = ensureSameVoiceChannel(ctx);
    if (!check.ok) {
      await ctx.reply(buildErrorEmbed(check.message, ctx.client));
      return;
    }

    const player = Player.get(ctx.guild.id);
    if (!player || player.queue.size() < 2) {
      await ctx.reply(buildErrorEmbed('Hàng chờ cần ít nhất 2 bài để xáo trộn.', ctx.client));
      return;
    }

    player.queue.shuffle();
    await ctx.reply(buildEmbed({ description: '🔀 Đã xáo trộn hàng chờ.', client: ctx.client }));
  },
};
