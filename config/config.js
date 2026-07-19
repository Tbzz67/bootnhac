'use strict';

const path = require('node:path');
const dotenv = require('dotenv');

// Nap file .env tu thu muc goc cua project (khong phai thu muc src/config)
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

function parseBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value).trim().toLowerCase() === 'true';
}

function parseInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseHexColor(value, fallback) {
  if (typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

const config = {
  token: process.env.TOKEN || '',
  clientId: process.env.CLIENT_ID || '',
  devGuildId: process.env.DEV_GUILD_ID || null,
  prefix: (process.env.PREFIX || 'D').trim(),
  embedColor: parseHexColor(process.env.EMBED_COLOR, '#5865F2'),
  embedErrorColor: parseHexColor(process.env.EMBED_ERROR_COLOR, '#ED4245'),
  idleTimeoutMs: parseInteger(process.env.IDLE_TIMEOUT_MINUTES, 5) * 60 * 1000,
  maxQueueSize: parseInteger(process.env.MAX_QUEUE_SIZE, 500),
  debugLog: parseBoolean(process.env.DEBUG_LOG, false),
  databasePath: path.join(__dirname, '..', 'database', 'bot.sqlite'),
};

function validateConfig() {
  const missing = [];
  if (!config.token) missing.push('TOKEN');
  if (!config.clientId) missing.push('CLIENT_ID');

  if (missing.length > 0) {
    throw new Error(
      `Thieu bien moi truong bat buoc trong file .env: ${missing.join(', ')}. ` +
        'Hay sao chep .env.example thanh .env va dien day du gia tri.'
    );
  }

  if (!/^[A-Za-z]$/.test(config.prefix)) {
    throw new Error(
      `PREFIX trong .env phai la 1 ky tu chu cai (vi du "D"), gia tri hien tai: "${config.prefix}"`
    );
  }
}

module.exports = { config, validateConfig };
