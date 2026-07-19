'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'skip',
  aliases: ['s', 'next'],
  description: 'Bỏ qua bài hát đang phát',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('skip').setDescription('Bỏ qua bài hát đang phát'),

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

    const skippedTitle = player.queue.currentTrack.title;
    const ok = player.skip();
    if (!ok) {
      await ctx.reply(buildErrorEmbed('Không thể bỏ qua lúc này.', ctx.client));
      return;
    }

    await ctx.reply(buildEmbed({ description: `⏭️ Đã bỏ qua **${skippedTitle}**.`, client: ctx.client }));
  },
};
