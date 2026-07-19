'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const { config } = require('../config/config');
const logger = require('../utils/logger');

const dbDir = path.dirname(config.databasePath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(config.databasePath);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id    TEXT PRIMARY KEY,
    volume      INTEGER NOT NULL DEFAULT 100,
    loop_mode   TEXT    NOT NULL DEFAULT 'off',
    autoplay    INTEGER NOT NULL DEFAULT 0,
    updated_at  INTEGER NOT NULL
  )
`);

const statements = {
  select: db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?'),
  insertDefault: db.prepare(
    'INSERT INTO guild_settings (guild_id, volume, loop_mode, autoplay, updated_at) VALUES (?, 100, \'off\', 0, ?)'
  ),
  updateVolume: db.prepare(
    'UPDATE guild_settings SET volume = ?, updated_at = ? WHERE guild_id = ?'
  ),
  updateLoopMode: db.prepare(
    'UPDATE guild_settings SET loop_mode = ?, updated_at = ? WHERE guild_id = ?'
  ),
  updateAutoplay: db.prepare(
    'UPDATE guild_settings SET autoplay = ?, updated_at = ? WHERE guild_id = ?'
  ),
};

function getGuildSettings(guildId) {
  let row = statements.select.get(guildId);
  if (!row) {
    statements.insertDefault.run(guildId, Date.now());
    row = statements.select.get(guildId);
  }
  return row;
}

function setVolume(guildId, volume) {
  getGuildSettings(guildId);
  statements.updateVolume.run(volume, Date.now(), guildId);
}

function setLoopMode(guildId, loopMode) {
  getGuildSettings(guildId);
  statements.updateLoopMode.run(loopMode, Date.now(), guildId);
}

function setAutoplay(guildId, enabled) {
  getGuildSettings(guildId);
  statements.updateAutoplay.run(enabled ? 1 : 0, Date.now(), guildId);
}

logger.debug(`Da ket noi database tai ${config.databasePath}`);

module.exports = {
  db,
  getGuildSettings,
  setVolume,
  setLoopMode,
  setAutoplay,
};
