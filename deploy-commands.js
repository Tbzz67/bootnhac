'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { REST, Routes } = require('discord.js');
const { config, validateConfig } = require('./config/config');
const logger = require('./utils/logger');

validateConfig();

/**
 * Quet thu muc src/commands giong het logic trong handlers/commandHandler.js
 * de lay slashData cua tung lenh, dung rieng cho script dang ky slash command
 * (khong khoi tao Client Discord day du nhu index.js).
 */
function collectSlashCommandsData() {
  const commandsRoot = path.join(__dirname, 'commands');
  const categories = fs
    .readdirSync(commandsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());

  const commandsData = [];

  for (const category of categories) {
    const categoryPath = path.join(commandsRoot, category.name);
    const files = fs.readdirSync(categoryPath).filter((f) => f.endsWith('.js'));

    for (const file of files) {
      const filePath = path.join(categoryPath, file);
      const command = require(filePath);

      if (!command.slashData) {
        logger.warn(`Bỏ qua "${filePath}" khi đăng ký slash command (thiếu slashData).`);
        continue;
      }

      commandsData.push(command.slashData.toJSON());
    }
  }

  return commandsData;
}

async function deploy() {
  const commandsData = collectSlashCommandsData();
  const rest = new REST().setToken(config.token);

  try {
    logger.info(`Đang đăng ký ${commandsData.length} slash command...`);

    if (config.devGuildId) {
      // Dang ky rieng cho 1 guild de cap nhat ngay lap tuc, dung khi dang test bot.
      await rest.put(Routes.applicationGuildCommands(config.clientId, config.devGuildId), {
        body: commandsData,
      });
      logger.info(
        `Đã đăng ký ${commandsData.length} slash command cho guild ${config.devGuildId} (cập nhật tức thì).`
      );
    } else {
      // Dang ky global, Discord co the mat toi ~1 gio de cap nhat toan bo server.
      await rest.put(Routes.applicationCommands(config.clientId), { body: commandsData });
      logger.info(
        `Đã đăng ký ${commandsData.length} slash command trên toàn cầu (có thể mất tới 1 giờ để cập nhật).`
      );
    }
  } catch (err) {
    logger.error('Lỗi khi đăng ký slash command', err);
    process.exit(1);
  }
}

deploy();
