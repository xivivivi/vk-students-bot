const { User, Role, Warning, Mute, Log } = require('../database');
const { Op } = require('sequelize');
const config = require('./config');

function createService(api) {
  const flood = new Map();
  async function log(peerId, action, actorId, targetId, details) {
    return Log.create({ peerId, action, actorId, targetId, details });
  }
  async function user(peerId, vkId) {
    const [result] = await User.findOrCreate({ where: { peerId, vkId } });
    return result;
  }
  async function role(peerId, vkId) {
    const existing = await Role.findOne({ where: { peerId, vkId } });
    if (existing) return existing.name;
    const data = await api('messages.getConversationMembers', { peer_id: peerId });
    const member = data.items.find(item => item.member_id === vkId);
    if (member?.is_owner) {
      await Role.findOrCreate({ where: { peerId, vkId }, defaults: { name: 'admin' } });
      return 'admin';
    }
    return 'user';
  }
  async function activeMute(peerId, vkId) {
    const mute = await Mute.findOne({ where: { peerId, vkId, active: true }, order: [['id', 'DESC']] });
    if (mute && mute.until <= new Date()) {
      await mute.update({ active: false });
      await log(peerId, 'unmute', null, vkId, 'Срок мута истёк');
      return null;
    }
    return mute;
  }
  async function mute(peerId, vkId, actorId, reason) {
    const until = new Date(Date.now() + config.muteMinutes * 60000);
    await Mute.update({ active: false }, { where: { peerId, vkId, active: true } });
    await Mute.create({ peerId, vkId, actorId, until });
    await log(peerId, 'mute', actorId, vkId, reason);
    return until;
  }
  async function warn(peerId, vkId, actorId, reason) {
    await user(peerId, vkId);
    await Warning.create({ peerId, vkId, actorId, reason });
    await log(peerId, 'warn', actorId, vkId, reason);
    const count = await Warning.count({ where: { peerId, vkId, active: true } });
    if (count >= 3 && !await activeMute(peerId, vkId)) await mute(peerId, vkId, actorId, 'Три предупреждения');
    return count;
  }
  async function floodCheck(peerId, vkId) {
    const key = `${peerId}:${vkId}`;
    const now = Date.now();
    const entry = flood.get(key) || { times: [], last: 0 };
    entry.times = entry.times.filter(time => time > now - 3000);
    entry.times.push(now);
    flood.set(key, entry);
    if (entry.times.length > 5 && now - entry.last >= 3000) {
      entry.last = now;
      await log(peerId, 'antiflood', vkId, vkId, 'Более 5 сообщений за 3 секунды');
      return true;
    }
    return false;
  }
  return { api, user, role, log, warn, mute, activeMute, floodCheck, models: { User, Role, Warning, Mute, Log }, Op };
}
module.exports = { createService };
