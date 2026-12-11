require('dotenv').config();
const VkBot = require('node-vk-bot-api');
const { handleMessage } = require('./handlers/menu');
const { createDispatcher } = require('./services/dispatcher');
const game = require('./handlers/game');
const installChat = require('./handlers/chat');
const { createMessageHistory } = require('./services/messageHistory');
const { db } = require('./database');
const installModeration = require('./moderation');
if (!process.env.VK_TOKEN) { console.error('Укажите VK_TOKEN в файле .env'); process.exit(1); }
const bot = new VkBot({ token: process.env.VK_TOKEN, group_id: Number(process.env.VK_GROUP_ID) || 244101905, execute_timeout: 50 });
const history = createMessageHistory();
bot.use((ctx, next) => ctx.message.peer_id > 2000000000 ? next() : undefined);
installModeration(bot, history);
installChat(bot, history);
let retryAfter = 0;
const poll = bot.startPolling.bind(bot);
bot.startPolling = (callback, ts) => {
  const delay = Math.max(0, retryAfter - Date.now());
  if (delay) return setTimeout(() => poll(callback, ts), delay);
  return poll(callback, ts);
};
const dispatcher = createDispatcher({
  handle: (id, message) => message.payload || (message.text || '').trim().toLowerCase() === 'меню' ? handleMessage(id, message) : { text: game.handleMessage(id, message.text) },
  send: async (peerId, response, randomId) => {
    const result = await bot.api('messages.send', {
      peer_ids: String(peerId), message: response.text, ...(response.keyboard ? { keyboard: JSON.stringify(response.keyboard) } : {}),
      random_id: randomId, v: "5.199", access_token: process.env.VK_TOKEN,
    });
    const sent = result.response?.[0];
    if (sent?.error) throw new Error('VK не отправил сообщение');
    if (!sent?.conversation_message_id) throw new Error('VK не вернул идентификатор сообщения');
    history.add(peerId, sent.conversation_message_id);
    return result;
  },
});
bot.on(ctx => dispatcher.dispatch(ctx.message, ctx.eventId));
db.sync().then(() => bot.startPolling(error => {
  if (error) { retryAfter = Date.now() + 300000; console.error('Ошибка подключения:', error.response?.error_msg || error.message, 'Повтор через 5 минут.'); return; }
  retryAfter = 0;
  console.log('Подключено к Long Poll');
})).catch(error => { console.error('Ошибка базы данных:', error.message); process.exitCode = 1; });


