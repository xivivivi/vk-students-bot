const config = require('../config');
const target = ctx => ctx.resolveTarget();
const member = id => `[id${id}|пользователь]`;

module.exports = [
  { name: '/rules', async run(ctx) { return config.rules; } },
  { name: '/warn', permission: 'moderator', async run(ctx) {
    const id = await target(ctx); if (!id) return config.texts.target;
    if (!await ctx.canModerate(id)) return config.texts.denied;
    const n = await ctx.service.warn(ctx.peer, id, ctx.actor, 'Команда /warn');
    return `${member(id)} получил предупреждение. Всего: ${n}.${n >= 3 ? ` Мут на ${config.muteMinutes} минут.` : ''}`;
  } },
  { name: '/warnings', async run(ctx) {
    const id = await target(ctx); if (!id) return config.texts.target;
    const n = await ctx.service.models.Warning.count({ where: { peerId: ctx.peer, vkId: id, active: true } });
    return `Предупреждений у ${member(id)}: ${n}.`;
  } },
  { name: '/mute', permission: 'moderator', async run(ctx) {
    const id = await target(ctx); if (!id) return config.texts.target;
    if (!await ctx.canModerate(id)) return config.texts.denied;
    await ctx.service.user(ctx.peer, id);
    await ctx.service.mute(ctx.peer, id, ctx.actor, 'Команда /mute');
    return `${member(id)} получает мут на ${config.muteMinutes} минут.`;
  } },
  { name: '/unmute', permission: 'moderator', async run(ctx) {
    const id = await target(ctx); if (!id) return config.texts.target;
    if (!await ctx.canModerate(id)) return config.texts.denied;
    const [count] = await ctx.service.models.Mute.update({ active: false }, { where: { peerId: ctx.peer, vkId: id, active: true } });
    if (count) await ctx.service.log(ctx.peer, 'unmute', ctx.actor, id, 'Команда /unmute');
    return count ? `Мут ${member(id)} снят.` : `У ${member(id)} нет активного мута.`;
  } },
  { name: '/mod', permission: 'admin', async run(ctx) {
    const id = await target(ctx); if (!id) return config.texts.target;
    if (await ctx.service.role(ctx.peer, id) === 'admin') return 'Администратор уже имеет права модератора.';
    await ctx.service.user(ctx.peer, id);
    const [record] = await ctx.service.models.Role.findOrCreate({ where: { peerId: ctx.peer, vkId: id }, defaults: { name: 'moderator' } });
    await record.update({ name: 'moderator' });
    await ctx.service.log(ctx.peer, 'role', ctx.actor, id, 'Назначен модератор');
    return `${member(id)} назначен модератором.`;
  } },
  { name: '/unmod', permission: 'admin', async run(ctx) {
    const id = await target(ctx); if (!id) return config.texts.target;
    if (await ctx.service.role(ctx.peer, id) === 'admin') return 'Роль администратора нельзя снять этой командой.';
    const [record] = await ctx.service.models.Role.findOrCreate({ where: { peerId: ctx.peer, vkId: id }, defaults: { name: 'user' } });
    await record.update({ name: 'user' });
    await ctx.service.log(ctx.peer, 'role', ctx.actor, id, 'Модератор снят');
    return `Роль модератора снята у ${member(id)}.`;
  } },
  { name: '/stats', async run(ctx) {
    const id = await target(ctx); if (!id) return config.texts.target;
    const user = await ctx.service.user(ctx.peer, id);
    const role = await ctx.service.role(ctx.peer, id);
    const warnings = await ctx.service.models.Warning.count({ where: { peerId: ctx.peer, vkId: id, active: true } });
    const mutes = await ctx.service.models.Mute.count({ where: { peerId: ctx.peer, vkId: id } });
    const names = { user: 'пользователь', moderator: 'модератор', admin: 'администратор' };
    return `Статистика ${member(id)}\nРоль: ${names[role]}\nПредупреждений: ${warnings}\nМутов: ${mutes}\nРегистрация: ${user.createdAt.toISOString().slice(0, 10)}`;
  } },
];

