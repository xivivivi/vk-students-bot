process.env.DB_PATH = ':memory:';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { db, Warning, Mute, Log } = require('./database');
const install = require('./moderation');

test('команды и события проходят через обработчик с правами и изоляцией бесед', async () => {
  await db.sync({ force: true });
  let handler, messageId = 0, nextCount = 0, denyDelete = false;
  const sent = [], deleted = [];
  const peer = 2000000001;
  const bot = {
    use(fn) { handler = fn; },
    async api(method, args) {
      if (method === 'messages.send') { sent.push(args.message); return { response: [{ conversation_message_id: ++messageId }] }; }
      if (method === 'messages.getConversationMembers') return { response: { items: [{member_id:1,is_owner:true},{member_id:2},{member_id:3},{member_id:4}] } };
      if (method === 'messages.delete') { if (denyDelete) throw new Error('denied'); deleted.push(Number(args.cmids)); return { response: [{response:1}] }; }
      if (method === 'users.get') return { response: [{id:2,first_name:'Тест'}] };
      throw new Error(method);
    },
  };
  install(bot, { add() {} });
  async function run(actor, text, options = {}) {
    const before = sent.length;
    const message = { type: 'message_new', peer_id: options.peer ?? peer, from_id: actor, text, conversation_message_id: options.cmid ?? 20, ...options.extra };
    await handler({message}, () => { nextCount++; });
    return sent.slice(before);
  }
  assert.match((await run(1, '/RuLeS'))[0], /Правила/);
  assert.match((await run(3, '/warn [id2|Тест]'))[0], /Недостаточно прав/);
  assert.match((await run(1, '/MoD [id2|Тест]'))[0], /назначен модератором/);
  assert.match((await run(2, '/warn id3'))[0], /Всего: 1/);
  assert.match((await run(1, '/warnings id3'))[0], /1/);
  assert.match((await run(1, '/stats id3'))[0], /Предупреждений: 1/);
  await run(1, '/warn id3');
  assert.match((await run(1, '/warn id3'))[0], /Мут на 60/);
  assert.equal(await Mute.count({where:{peerId:peer,vkId:3,active:true}}),1);
  assert.deepEqual(await run(3,'запрещённое сообщение',{cmid:71}), []);
  assert.ok(deleted.includes(71));
  denyDelete = true;
  assert.match((await run(3,'ограничен',{cmid:72}))[0], /временно ограничены/);
  denyDelete = false;
  assert.match((await run(1,'/unmute id3'))[0], /снят/);
  assert.match((await run(1,'/mute id3'))[0], /60 минут/);
  assert.match((await run(1,'/unmute id3'))[0], /снят/);
  assert.match((await run(1,'/unmod id2'))[0], /снята/);
  assert.match((await run(2,'/mute id3'))[0], /Недостаточно прав/);
  assert.match((await run(1,'/warn id999'))[0], /Укажите пользователя/);
  assert.deepEqual(await run(1,'/warn id3',{peer:1}), []);
  assert.equal(nextCount, 1);
  assert.match((await run(4,'',{extra:{action:{type:'chat_invite_user_by_link',member_id:4}}}))[0], /Добро пожаловать/);
  for(let i=0;i<5;i++) await run(4,'тест');
  assert.match((await run(4,'ещё'))[0], /антифлуд/);
  assert.equal(await Warning.count({where:{peerId:peer,vkId:4}}),1);
  for (const action of ['role','warn','mute','unmute','join','antiflood']) assert.ok(await Log.count({where:{peerId:peer,action}})>0, action);
  assert.equal(await Warning.count({where:{peerId:peer+1}}),0);
  await db.close();
});
