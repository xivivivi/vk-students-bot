const { createHash } = require('node:crypto');

function createDispatcher({ send, handle, wait = ms => new Promise(resolve => setTimeout(resolve, ms)), log = console.error }) {
  const queues = new Map();
  const seen = new Map();
  const maxSeen = 5000;

  function dispatch(message, eventId) {
    if (message.type !== 'message_new' || !message.from_id || !message.peer_id || message.action) return Promise.resolve();
    const id = eventId || (message.id ? `${message.peer_id}:${message.id}` : null);
    if (id && seen.has(id)) return Promise.resolve();
    if (id) {
      seen.set(id, true);
      if (seen.size > maxSeen) seen.delete(seen.keys().next().value);
    }
    const key = `${message.peer_id}:${message.from_id}`;
    const previous = queues.get(key) || Promise.resolve();
    const job = previous.catch(() => {}).then(async () => {
      const reply = handle(message.from_id, message);
      const randomId = id ? createHash('sha256').update(String(id)).digest().readInt32LE(0) : Math.floor(Math.random() * 2147483647);
      for (let attempt = 0; attempt < 3; attempt++) {
        try { await send(message.peer_id, reply, randomId); return; }
        catch (error) {
          const code = error.response?.error_code;
          const transient = !code || [1, 6, 9, 10, 29].includes(code);
          if (!transient || attempt === 2) {
            log('Не удалось отправить ответ:', error.response?.error_msg || error.message);
            return;
          }
          await wait((code === 29 ? 30000 : 1000) * (attempt + 1));
        }
      }
    });
    queues.set(key, job);
    job.finally(() => { if (queues.get(key) === job) queues.delete(key); }).catch(() => {});
    return job;
  }
  return { dispatch };
}
module.exports = { createDispatcher };
