const { test } = require('node:test');
const assert = require('node:assert/strict');
const { handleMessage } = require('./handlers/menu');

test('четыре раздела и кнопка назад', () => {
  const user = 1;
  const main = handleMessage(user, { text: 'привет' });
  assert.deepEqual(main.keyboard.buttons.flat().map(b => b.action.label), ['Курсы', 'Новости', 'Профиль', 'Настройки']);
  for (const id of ['courses', 'news', 'profile', 'settings']) {
    const section = handleMessage(user, { payload: JSON.stringify({ menu: id }) });
    assert.equal(section.keyboard.buttons[0][0].action.label, 'Назад');
    assert.match(handleMessage(user, { payload: JSON.stringify({ menu: 'main' }) }).text, /Главное меню/);
  }
});
test('ручной текст не меняет раздел, состояние пользователей раздельно', () => {
  handleMessage(10, { payload: JSON.stringify({ menu: 'news' }) });
  assert.match(handleMessage(10, { text: 'Назад' }).text, /Новости/);
  assert.match(handleMessage(10, { text: 'Курсы', payload: 'invalid' }).text, /Новости/);
  assert.match(handleMessage(11, { text: 'Новости' }).text, /Главное меню/);
  assert.match(handleMessage(10, { payload: JSON.stringify({ menu: 'MAIN' }) }).text, /Главное меню/);
});
