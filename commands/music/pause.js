'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'pause',
  aliases: [],
  description: 'Tạm dừng bài hát đang phát',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('pause').setDescription('Tạm dừng bài hát đang phát'),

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

    const ok = player.pause();
    if (!ok) {
      await ctx.reply(buildErrorEmbed('Không thể tạm dừng lúc này.', ctx.client));
      return;
    }

    await ctx.reply(buildEmbed({ description: '⏸️ Đã tạm dừng bài hát.', client: ctx.client }));
  },
};
