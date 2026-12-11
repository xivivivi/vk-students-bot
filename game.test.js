const { test } = require('node:test');
const assert = require('node:assert/strict');
const { handleMessage } = require('./handlers/game');

test('меч помогает победить монстра', () => {
  const id = 101;
  assert.match(handleMessage(id, 'НАЧАТЬ ИГРУ'), /сундук/i);
  handleMessage(id, 'сундук');
  handleMessage(id, 'ВЗЯТЬ МЕЧ');
  assert.match(handleMessage(id, 'инвентарь'), /меч/);
  handleMessage(id, 'зал');
  assert.match(handleMessage(id, 'сражаться'), /Победа/);
  assert.match(handleMessage(id, 'статус'), /игра окончена/i);
});
test('без меча можно проиграть, а сброс очищает инвентарь', () => {
  const id = 102;
  handleMessage(id, 'начать игру');
  handleMessage(id, 'проход');
  handleMessage(id, 'зал');
  assert.match(handleMessage(id, 'сражаться'), /Поражение/);
  handleMessage(id, 'начать заново');
  assert.match(handleMessage(id, 'инвентарь'), /пусто/);
  assert.match(handleMessage(id, 'статус'), /вход в пещеру/);
});
test('прогресс игроков независим; существует выход через лаз', () => {
  handleMessage(103, 'начать игру');
  handleMessage(104, 'начать игру');
  handleMessage(103, 'сундук');
  handleMessage(103, 'взять меч');
  assert.match(handleMessage(104, 'инвентарь'), /пусто/);
  handleMessage(104, 'проход');
  assert.match(handleMessage(104, 'лаз'), /Победа/);
  assert.match(handleMessage(103, 'статус'), /развилка/);
  handleMessage(103, 'начать заново');
  assert.match(handleMessage(103, 'инвентарь'), /пусто/);
});
