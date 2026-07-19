'use strict';

const { EmbedBuilder } = require('discord.js');
const { config } = require('../config/config');

function buildEmbed({
  title,
  description,
  fields,
  thumbnail,
  image,
  client,
  footerText,
  color,
} = {}) {
  const embed = new EmbedBuilder()
    .setColor(color || config.embedColor)
    .setTimestamp();

  if (title) embed.setTitle(title);
  if (description) embed.setDescription(description);
  if (Array.isArray(fields) && fields.length > 0) embed.addFields(fields);
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (image) embed.setImage(image);

  const footer = footerText || client?.user?.username || 'Music Bot';
  const footerIcon = client?.user?.displayAvatarURL?.() || undefined;
  embed.setFooter({ text: footer, iconURL: footerIcon });

  return embed;
}

function buildErrorEmbed(message, client) {
  return buildEmbed({
    title: '❌ Đã xảy ra lỗi',
    description: message,
    color: config.embedErrorColor,
    client,
  });
}

function buildSuccessEmbed(message, client) {
  return buildEmbed({
    title: '✅ Thành công',
    description: message,
    client,
  });
}

module.exports = { buildEmbed, buildErrorEmbed, buildSuccessEmbed };
