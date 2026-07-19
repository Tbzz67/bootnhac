'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');
const { setAutoplay } = require('../../database/db');

module.exports = {
  name: 'autoplay',
  aliases: ['ap'],
  description: 'Bật/tắt tự động phát bài liên quan khi hết hàng chờ',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('autoplay').setDescription('Bật/tắt tự động phát bài liên quan'),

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

    player.queue.autoplay = !player.queue.autoplay;
    setAutoplay(ctx.guild.id, player.queue.autoplay);

    const status = player.queue.autoplay ? '✅ Đã bật' : '➡️ Đã tắt';
    await ctx.reply(buildEmbed({ description: `${status} chế độ tự động phát (autoplay).`, client: ctx.client }));
  },
};
