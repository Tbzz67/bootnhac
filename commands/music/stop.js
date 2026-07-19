'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'stop',
  aliases: ['leave', 'disconnect', 'dc'],
  description: 'Dừng phát nhạc, xóa hàng chờ và rời kênh thoại',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('stop').setDescription('Dừng phát nhạc và rời kênh thoại'),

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

    player.stop();
    player.destroy();

    await ctx.reply(buildEmbed({ description: '⏹️ Đã dừng nhạc, xóa hàng chờ và rời kênh thoại.', client: ctx.client }));
  },
};
