'use strict';

function getBotVoiceChannel(guild) {
  return guild.members.me?.voice?.channel || null;
}

function ensureUserInVoice(ctx) {
  if (!ctx.voiceChannel) {
    return { ok: false, message: '🔇 Bạn cần vào một kênh thoại trước khi dùng lệnh này.' };
  }
  return { ok: true };
}

function ensureSameVoiceChannel(ctx) {
  const botChannel = getBotVoiceChannel(ctx.guild);
  if (!botChannel) {
    return { ok: false, message: '❌ Bot hiện không ở trong kênh thoại nào.' };
  }
  if (!ctx.voiceChannel) {
    return { ok: false, message: '🔇 Bạn cần vào kênh thoại trước khi điều khiển nhạc.' };
  }
  if (ctx.voiceChannel.id !== botChannel.id) {
    return {
      ok: false,
      message: `🔇 Bạn phải ở cùng kênh thoại **${botChannel.name}** với bot để điều khiển nhạc.`,
    };
  }
  return { ok: true };
}

function ensureBotVoicePermissions(voiceChannel) {
  const botMember = voiceChannel.guild.members.me;
  const permissions = voiceChannel.permissionsFor(botMember);

  if (!permissions?.has('Connect') || !permissions?.has('Speak')) {
    return {
      ok: false,
      message: `❌ Bot thiếu quyền **Connect** hoặc **Speak** trong kênh thoại **${voiceChannel.name}**. Hãy liên hệ quản trị viên server.`,
    };
  }
  return { ok: true };
}

module.exports = {
  getBotVoiceChannel,
  ensureUserInVoice,
  ensureSameVoiceChannel,
  ensureBotVoicePermissions,
};
