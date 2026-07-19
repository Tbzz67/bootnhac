'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const { config } = require('../config/config');
const { buildErrorEmbed } = require('../utils/embeds');
const logger = require('../utils/logger');

function normalizeReplyPayload(payload) {
  if (typeof payload === 'string') return { content: payload };
  if (payload instanceof EmbedBuilder) return { embeds: [payload] };
  return payload;
}

function loadCommands(client) {
  client.commands = new Map();
  client.aliases = new Map();

  const commandsRoot = path.join(__dirname, '..', 'commands');
  const categories = fs
    .readdirSync(commandsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());

  for (const category of categories) {
    const categoryPath = path.join(commandsRoot, category.name);
    const files = fs.readdirSync(categoryPath).filter((f) => f.endsWith('.js'));

    for (const file of files) {
      const filePath = path.join(categoryPath, file);
      delete require.cache[require.resolve(filePath)];
      const command = require(filePath);

      if (!command.name || typeof command.execute !== 'function') {
        logger.warn(`Bỏ qua file lệnh không hợp lệ (thiếu name hoặc execute): ${filePath}`);
        continue;
      }

      command.category = command.category || category.name;
      client.commands.set(command.name, command);

      for (const alias of command.aliases || []) {
        client.aliases.set(alias, command.name);
      }
    }
  }

  logger.info(`Đã tải ${client.commands.size} lệnh từ ${categories.length} thư mục.`);
}

function buildPrefixContext(message, args) {
  const guild = message.guild;

  return {
    client: message.client,
    guild,
    channel: message.channel,
    member: message.member,
    user: message.author,
    voiceChannel: message.member.voice.channel || null,
    isSlash: false,
    args,

    async reply(payload) {
      return message.channel.send(normalizeReplyPayload(payload));
    },

    async deferReply() {},

    getString(index) {
      return args[index] !== undefined ? args[index] : null;
    },

    getRemainder(fromIndex = 0) {
      const rest = args.slice(fromIndex).join(' ').trim();
      return rest.length > 0 ? rest : null;
    },

    getInteger(index) {
      const value = Number.parseInt(args[index], 10);
      return Number.isFinite(value) ? value : null;
    },
  };
}

function buildSlashContext(interaction) {
  const guild = interaction.guild;

  return {
    client: interaction.client,
    guild,
    channel: interaction.channel,
    member: interaction.member,
    user: interaction.user,
    voiceChannel: interaction.member.voice.channel || null,
    isSlash: true,
    args: [],

    async reply(payload) {
      const data = normalizeReplyPayload(payload);
      if (interaction.deferred || interaction.replied) {
        return interaction.editReply(data);
      }
      return interaction.reply(data);
    },

    async deferReply() {
      if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply();
      }
    },

    getString(index, optionName) {
      return interaction.options.getString(optionName) ?? null;
    },

    getRemainder() {
      return interaction.options.getString('query') ?? null;
    },

    getInteger(index, optionName) {
      return interaction.options.getInteger(optionName) ?? null;
    },
  };
}

async function handleMessageCommand(message) {
  if (message.author.bot || !message.guild) return;

  const prefix = config.prefix;
  if (!message.content.toLowerCase().startsWith(prefix.toLowerCase())) return;

  const withoutPrefix = message.content.slice(prefix.length).trim();
  if (!withoutPrefix) return;

  const args = withoutPrefix.split(/\s+/);
  const commandName = args.shift().toLowerCase();

  const client = message.client;
  const resolvedName = client.commands.has(commandName)
    ? commandName
    : client.aliases.get(commandName);
  if (!resolvedName) return;

  const command = client.commands.get(resolvedName);
  const ctx = buildPrefixContext(message, args);

  try {
    await command.execute(ctx);
  } catch (err) {
    logger.error(`Lỗi khi thực thi lệnh prefix "${resolvedName}"`, err);
    await message.channel
      .send({ embeds: [buildErrorEmbed('Đã xảy ra lỗi không mong muốn khi thực hiện lệnh này.', client)] })
      .catch(() => {});
  }
}

async function handleSlashCommand(interaction) {
  if (!interaction.isChatInputCommand()) return;

  const client = interaction.client;
  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  const ctx = buildSlashContext(interaction);

  try {
    await command.execute(ctx);
  } catch (err) {
    logger.error(`Lỗi khi thực thi slash command "${interaction.commandName}"`, err);
    const payload = {
      embeds: [buildErrorEmbed('Đã xảy ra lỗi không mong muốn khi thực hiện lệnh này.', client)],
    };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(payload).catch(() => {});
    } else {
      await interaction.reply({ ...payload, ephemeral: true }).catch(() => {});
    }
  }
}

module.exports = {
  loadCommands,
  handleMessageCommand,
  handleSlashCommand,
};
