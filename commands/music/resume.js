'use strict';

const { SlashCommandBuilder } = require('discord.js');
const Player = require('../../music/player');
const { ensureSameVoiceChannel } = require('../../utils/permissions');
const { buildEmbed, buildErrorEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'resume',
  aliases: ['unpause'],
  description: 'Tiếp tục phát bài hát đang tạm dừng',
  category: 'music',

  slashData: new SlashCommandBuilder().setName('resume').setDescription('Tiếp tục phát bài hát đang tạm dừng'),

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

    const ok = player.resume();
    if (!ok) {
      await ctx.reply(buildErrorEmbed('Bài hát hiện không ở trạng thái tạm dừng.', ctx.client));
      return;
    }

    await ctx.reply(buildEmbed({ description: '▶️ Đã tiếp tục phát.', client: ctx.client }));
  },
};
