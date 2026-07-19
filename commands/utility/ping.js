'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { buildEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'ping',
  aliases: [],
  description: 'Kiểm tra độ trễ của bot',
  category: 'utility',

  slashData: new SlashCommandBuilder().setName('ping').setDescription('Kiểm tra độ trễ của bot'),

  async execute(ctx) {
    const wsLatency = Math.round(ctx.client.ws.ping);
    await ctx.reply(
      buildEmbed({
        title: '🏓 Pong!',
        description: `Độ trễ WebSocket: **${wsLatency}ms**`,
        client: ctx.client,
      })
    );
  },
};
