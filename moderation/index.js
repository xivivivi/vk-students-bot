const fs = require('node:fs');
const path = require('node:path');
const { randomInt } = require('node:crypto');
const { createService } = require('./service');
const config = require('./config');
const { targetFrom } = require('./helpers');

module.exports = function installModeration(bot, history) {
  const api = async (method, params) => (await bot.api(method, { ...params, v: '5.199', access_token: process.env.VK_TOKEN })).response;
  const service = createService(api);
  const registry = new Map();
  for (const file of fs.readdirSync(path.join(__dirname, 'commands')).filter(name => name.endsWith('.js'))) {
    for (const command of require(path.join(__dirname, 'commands', file))) registry.set(command.name, command);
  }
  const queue = new Map();
  bot.use((ctx, next) => {
    const message = ctx.message;
    if (message.type !== 'message_new' || message.peer_id <= 2000000000 || message.from_id <= 0) return next();
    const peer = message.peer_id, actor = message.from_id;
    const previous = queue.get(peer) || Promise.resolve();
    const job = previous.catch(() => {}).then(async () => {
      async function send(text) {
        const [result] = await api('messages.send', { peer_ids: String(peer), message: text, random_id: randomInt(1, 2147483647) });
        if (!result?.conversation_message_id) throw new Error('Ошибка отправки сообщения VK');
        history.add(peer, result.conversation_message_id);
      }
      try {
        await service.user(peer, actor);
        if (message.action?.type === 'chat_invite_user' || message.action?.type === 'chat_invite_user_by_link') {
          const id = message.action.member_id || actor;
          if (id > 0) { await service.user(peer, id); await service.log(peer, 'join', actor, id, 'Новый участник'); await send(config.texts.welcome(id)); }
          return;
        }
        if (message.action) return;
        const role = await service.role(peer, actor);
        if (role === 'user' && await service.activeMute(peer, actor)) {
          try {
            const result = await api('messages.delete', { peer_id: peer, cmids: String(message.conversation_message_id), delete_for_all: 1 });
            if (!Array.isArray(result) || !result.some(item => item.response === 1)) throw new Error('VK не удалил сообщение');
          } catch { await send(config.texts.muted(actor)); }
          return;
        }
        if (role === 'user' && await service.floodCheck(peer, actor)) {
          const count = await service.warn(peer, actor, null, 'Антифлуд');
          await send(`[id${actor}|Участник], антифлуд: предупреждений ${count}.${count >= 3 ? ' Выдан мут.' : ''}`);
          return;
        }
        const command = registry.get(String(message.text || '').trim().split(/\s+/)[0].toLowerCase());
        if (!command) return next();
        if ((command.permission === 'admin' && role !== 'admin') || (command.permission === 'moderator' && role === 'user')) return send(config.texts.denied);
        const canModerate = async id => {
          if (id === actor) return false;
          const targetRole = await service.role(peer, id);
          return targetRole === 'user' || (role === 'admin' && targetRole === 'moderator');
        };
        const resolveTarget = async () => {
          let id = targetFrom(message);
          if (!id) {
            const name = String(message.text || '').match(/(?:^|\s)@([\w.]+)(?=\s|$)/);
            if (name) {
              const users = await api('users.get', { user_ids: name[1] });
              id = users[0]?.id;
            }
          }
          if (!id) return null;
          const members = await api('messages.getConversationMembers', { peer_id: peer });
          return members.items.some(item => item.member_id === id) ? id : null;
        };
        await send(await command.run({ message, peer, actor, role, service, canModerate, resolveTarget }));
      } catch (error) {
        console.error('Ошибка модерации:', error.response?.error_msg || error.message);
        try { await send(config.texts.error); } catch (sendError) { console.error('Ошибка VK:', sendError.response?.error_msg || sendError.message); }
      }
    });
    queue.set(peer, job);
    job.finally(() => { if (queue.get(peer) === job) queue.delete(peer); }).catch(() => {});
    return job;
  });
};
