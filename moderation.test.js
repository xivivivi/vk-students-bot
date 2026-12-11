process.env.DB_PATH = ':memory:';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { db, User, Role, Warning, Mute, Log } = require('./database');
const { createService } = require('./moderation/service');
const commands = require('./moderation/commands/core');

test('роли, предупреждения, муты и антифлуд по беседам', async () => {
  await db.sync({ force: true });
  const service = createService(async method => {
    if (method === 'messages.getConversationMembers') return { items: [{ member_id: 1, is_owner: true }, { member_id: 2 }, { member_id: 3 }] };
  });
  const peer = 2000000001;
  assert.equal(await service.role(peer, 1), 'admin');
  const ctx = { peer, actor: 1, service, resolveTarget: async () => 2, canModerate: async () => true };
  const invoke = name => commands.find(c => c.name === name).run(ctx);
  assert.match(await invoke('/mod'), /назначен модератором/);
  assert.equal(await service.role(peer, 2), 'moderator');
  await invoke('/unmod');
  assert.equal(await service.role(peer, 2), 'user');
  for (let i = 0; i < 3; i++) await invoke('/warn');
  assert.equal(await Warning.count({ where: { peerId: peer, vkId: 2 } }), 3);
  assert.ok(await service.activeMute(peer, 2));
  assert.equal(await Mute.count({ where: { peerId: peer, vkId: 2 } }), 1);
  assert.match(await invoke('/stats'), /Предупреждений: 3/);
  await invoke('/unmute');
  assert.equal(await service.activeMute(peer, 2), null);
  for (let i = 0; i < 5; i++) assert.equal(await service.floodCheck(peer, 3), false);
  assert.equal(await service.floodCheck(peer, 3), true);
  assert.equal(await service.floodCheck(peer, 3), false);
  await service.log(peer, 'antiflood', 3, 3, 'test');
  for (const action of ['role', 'warn', 'mute', 'unmute', 'antiflood']) assert.ok(await Log.count({ where: { peerId: peer, action } }) > 0);
  assert.equal(await Warning.count({ where: { peerId: peer + 1, vkId: 2 } }), 0);
  assert.ok(await User.count());
  await db.close();
});
