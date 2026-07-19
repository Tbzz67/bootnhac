'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'remove',
  aliases: ['rm', 'delete'],
  description: 'Xóa 1 bài hát khỏi hàng chờ theo vị trí',
  category: 'music',
  usage: '<vị trí trong hàng chờ>',

  slashData: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Xóa 1 bài hát khỏi hàng chờ theo vị trí')
    .addIntegerOption((option) =>
      option.setName('position').setDescription('Vị trí bài hát trong hàng chờ').setRequired(true)
    ),

  async execute(ctx) {
    const check = ensureSameVoiceChannel(ctx);
    if (!check.ok) {
      await ctx.reply(buildErrorEmbed(check.message, ctx.client));
      return;
    }

    const position = ctx.isSlash ? ctx.getInteger(0, 'position') : ctx.getInteger(0);
    if (!position) {
      await ctx.reply(buildErrorEmbed('Bạn cần nhập vị trí bài hát cần xóa, ví dụ: `Dremove 3`', ctx.client));
      return;
    }

    const player = Player.get(ctx.guild.id);
    if (!player) {
      await ctx.reply(buildErrorEmbed('Bot hiện không phát nhạc trong server này.', ctx.client));
      return;
    }

    const removed = player.queue.removeTrack(position);
    if (!removed) {
      await ctx.reply(buildErrorEmbed(`Không tìm thấy bài hát ở vị trí #${position}.`, ctx.client));
      return;
    }

    await ctx.reply(buildEmbed({ description: `🗑️ Đã xóa **${removed.title}** khỏi hàng chờ.`, client: ctx.client }));
  },
};
