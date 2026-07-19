'use strict';

const { config } = require('../config/config');

const COLORS = {
  reset: '\x1b[0m',
  gray: '\x1b[90m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

function timestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function format(level, color, message) {
  return `${COLORS.gray}[${timestamp()}]${COLORS.reset} ${color}${level}${COLORS.reset} ${message}`;
}

const logger = {
  info(message) {
    console.log(format('INFO ', COLORS.green, message));
  },
  warn(message) {
    console.warn(format('WARN ', COLORS.yellow, message));
  },
  error(message, err) {
    const detail = err instanceof Error ? `\n${err.stack}` : err ? `\n${String(err)}` : '';
    console.error(format('ERROR', COLORS.red, `${message}${detail}`));
  },
  music(message) {
    console.log(format('MUSIC', COLORS.magenta, message));
  },
  debug(message) {
    if (!config.debugLog) return;
    console.log(format('DEBUG', COLORS.cyan, message));
  },
};

module.exports = logger;
