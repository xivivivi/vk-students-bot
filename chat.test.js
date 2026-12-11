const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createMessageHistory } = require('./services/messageHistory');
const installChat = require('./handlers/chat');

test('команды беседы, сохранение истории и удаление ответов других обработчиков', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-bot-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'history.json');
  let history = createMessageHistory(file);
  const peer = 2000000001;
  history.add(peer, 40);
  history = createMessageHistory(file);
  const calls = [];
  let middleware;
  let next = 0;
  let id = 40;
  const bot = {
    use(fn) { middleware = fn; },
    async api(method, params) {
      calls.push({ method, params });
      if (method === 'messages.send') return { response: [{ conversation_message_id: ++id }] };
      if (method === 'users.get') return { response: [{ first_name: 'Анна', last_name: 'Иванова' }] };
      if (method === 'messages.getConversationMembers') return { response: { items: [{ member_id: -1 }, { member_id: 8 }] } };
      if (method === 'messages.delete') return { response: [{ conversation_message_id: Number(params.cmids), response: 1 }] };
      return { response: 1 };
    },
  };
  installChat(bot, history);
  async function run(text, target = peer) {
    await middleware({ message: { type: 'message_new', text, peer_id: target, from_id: 8 } }, () => { next++; });
  }
  await run('/ПиНг', 8);
  assert.equal(calls.length, 0);
  assert.equal(next, 0);
  await run('/КтОя');
  assert.equal(calls.at(-1).params.message, 'Анна Иванова');
  await run('/РАНДОМ');
  assert.equal(calls.find(call => call.method === 'messages.getConversationMembers').params.peer_id, peer);
  await run('/МонЕТКа');
  assert.ok(['Орёл', 'Решка'].includes(calls.at(-1).params.message));
  await run('/пИнГ');
  assert.match(calls.at(-1).params.message, /^Понг! \d+\.\d мс$/);
  await run('/уДаЛиТь 5');
  assert.deepEqual(calls.filter(call => call.method === 'messages.delete').map(call => Number(call.params.cmids)), [44, 43, 42, 41, 40]);
  assert.deepEqual(createMessageHistory(file).latest(peer, 10), []);
  await run('привет');
  assert.equal(next, 1);
});
