'use strict';

const { Client, GatewayIntentBits, Partials } = require('discord.js');
const { config, validateConfig } = require('./config/config');
const logger = require('./utils/logger');
const Player = require('./music/player');
const {
  loadCommands,
  handleMessageCommand,
  handleSlashCommand,
} = require('./handlers/commandHandler');

// Dung lai ngay tu dau neu thieu cau hinh bat buoc (TOKEN/CLIENT_ID), tranh
// truong hop bot khoi dong roi moi crash mo ho luc login Discord.
validateConfig();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

// Nap toan bo lenh (prefix + slash) tu thu muc src/commands truoc khi bot online.
loadCommands(client);

client.once('ready', () => {
  logger.info(`Đã đăng nhập với tên ${client.user.tag} (${client.commands.size} lệnh đã sẵn sàng).`);
  client.user.setActivity(`${config.prefix}help | /help`, { type: 2 }); // 2 = Listening
});

// Lenh dang prefix (vi du: Dplay, dplay...)
client.on('messageCreate', (message) => {
  handleMessageCommand(message).catch((err) => {
    logger.error('Lỗi không mong muốn khi xử lý lệnh prefix', err);
  });
});

// Lenh dang slash command (/play, /skip...)
client.on('interactionCreate', (interaction) => {
  handleSlashCommand(interaction).catch((err) => {
    logger.error('Lỗi không mong muốn khi xử lý slash command', err);
  });
});

client.on('error', (err) => {
  logger.error('Lỗi Discord Client', err);
});

client.on('warn', (message) => {
  logger.warn(`Discord Client warning: ${message}`);
});

process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Promise Rejection', err);
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', err);
});

/**
 * Don dep toan bo Player dang hoat dong (roi voice, huy timer) truoc khi
 * thoat tien trinh, tranh de lai ket noi voice "treo" tren Discord.
 */
function shutdown(signal) {
  logger.info(`Nhận tín hiệu ${signal}, đang dọn dẹp và tắt bot...`);
  for (const player of Player.players.values()) {
    try {
      player.destroy();
    } catch (err) {
      logger.debug(`Bỏ qua lỗi khi dọn dẹp player lúc tắt bot: ${err.message}`);
    }
  }
  client.destroy();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

client.login(config.token).catch((err) => {
  logger.error('Không thể đăng nhập vào Discord. Kiểm tra lại TOKEN trong .env.', err);
  process.exit(1);
});
