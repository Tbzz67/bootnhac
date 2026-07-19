'use strict';

const { SlashCommandBuilder } = require('discord.js');
const { config } = require('../../config/config');
const { buildEmbed } = require('../../utils/embeds');

module.exports = {
  name: 'help',
  aliases: ['h', 'commands'],
  description: 'Xem danh sách tất cả các lệnh của bot',
  category: 'utility',

  slashData: new SlashCommandBuilder().setName('help').setDescription('Xem danh sách tất cả các lệnh của bot'),

  async execute(ctx) {
    const client = ctx.client;
    const categories = new Map();

    for (const command of client.commands.values()) {
      const list = categories.get(command.category) || [];
      list.push(command);
      categories.set(command.category, list);
    }

    const fields = [...categories.entries()].map(([category, commands]) => ({
      name: `📁 ${category}`,
      value: commands
        .map((c) => `\`${config.prefix}${c.name}\` — ${c.description}`)
        .join('\n'),
      inline: false,
    }));

    await ctx.reply(
      buildEmbed({
        title: '📖 Danh sách lệnh',
        description: `Prefix hiện tại: \`${config.prefix}\` (hoặc dùng slash command \`/\`)`,
        fields,
        client,
      })
    );
  },
};
