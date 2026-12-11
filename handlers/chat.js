const { randomInt } = require('node:crypto');

module.exports = function install(bot, history) {
  const api = async (method, params) => (await bot.api(method, { ...params, v: "5.199", access_token: process.env.VK_TOKEN })).response;
  bot.use(async (ctx, next) => {
    const start = performance.now();
    const { type, text, peer_id: peer, from_id: sender } = ctx.message;
    const command = String(text || '').trim().toLowerCase();
    const cleanup = /^\/удалить(?:\s+(\d+))?$/u.exec(command);
    if (!cleanup && !['/пинг', '/ктоя', '/монетка', '/рандом'].includes(command)) return next();
    if (type !== 'message_new' || !(peer > 2000000000) || !(sender > 0)) return;

    async function send(message) {
      const [sent] = await api('messages.send', {
        peer_ids: String(peer), message, random_id: randomInt(1, 2147483647)
      });
      if (!sent?.conversation_message_id || sent.error) throw new Error('send response: ' + JSON.stringify(sent));
      history.add(peer, sent.conversation_message_id);
      return sent.conversation_message_id;
    }

    try {
      if (cleanup) {
        const count = Number(cleanup[1] ?? 1);
        if (count < 1 || count > 50) return await send('Формат: /удалить N, где N от 1 до 50.');
        const ids = history.latest(peer, count);
        if (!ids.length) return await send('В этой беседе пока нет сохранённых ответов.');
        for (const id of ids) {
          const result = await api('messages.delete', {
            peer_id: peer, cmids: String(id), delete_for_all: 1
          });
          const deleted = Array.isArray(result)
            ? result.some(item => item.conversation_message_id === id && item.response === 1)
            : Number(result[id]) === 1;
          if (!deleted) throw new Error('Не удалось удалить сообщение');
          history.remove(peer, id);
        }
      } else if (command === '/пинг') {
        const id = await send('Проверяю…');
        const ms = (performance.now() - start).toFixed(1);
        await api('messages.edit', { peer_id: peer, conversation_message_id: id, message: 'Понг! ' + ms + ' мс' });
      } else if (command === '/монетка') {
        await send(['Орёл', 'Решка'][randomInt(2)]);
      } else {
        let id = sender;
        if (command === '/рандом') {
          const { items } = await api('messages.getConversationMembers', { peer_id: peer });
          const people = items.filter(member => member.member_id > 0);
          if (!people.length) return await send('В беседе нет пользователей для выбора.');
          id = people[randomInt(people.length)].member_id;
        }
        const [user] = await api('users.get', { user_ids: id });
        await send(user.first_name + ' ' + user.last_name);
      }
    } catch (err) {
      console.error('Ошибка команды VK', command.split(/\s/)[0], err.response?.error_code ?? err.code ?? '', err.response?.error_msg ?? err.message);
      await send('Не удалось выполнить команду. Проверьте права бота в беседе.').catch(() => {});
    }
  });
};



