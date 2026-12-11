const games = new Map();

const scenes = {
  entrance: 'Ты очнулся в пещере. Слева виден сундук, справа — проход. Напиши «сундук» или «проход».',
  chest: 'В сундуке лежит меч. Напиши «взять меч» или «оставить».',
  tunnel: 'Впереди развилка: тёмный зал и узкий лаз. Напиши «зал» или «лаз».',
  monster: 'В зале стоит монстр. Напиши «сражаться» или «бежать».',
};

function play(userId, input) {
  const command = (input || '').trim().toLocaleLowerCase('ru-RU');
  let game = games.get(userId);
  if (command === 'начать игру' || command === 'начать заново') {
    game = { stage: 'entrance', inventory: [], outcome: null };
    games.set(userId, game);
    return 'Новая игра началась. ' + scenes.entrance;
  }
  if (command === 'инвентарь') return game ? `Инвентарь: ${game.inventory.length ? game.inventory.join(', ') : 'пусто'}.` : 'Сначала напиши «Начать игру».';
  if (command === 'статус') {
    if (!game) return 'Сначала напиши «Начать игру».';
    const names = { entrance: 'вход в пещеру', chest: 'сундук', tunnel: 'развилка', monster: 'зал с монстром', end: 'игра окончена' };
    return `Место: ${names[game.stage]}. ${game.outcome || 'Игра продолжается.'}`;
  }
  if (!game) return null;
  if (game.stage === 'end') return 'Игра окончена. Напиши «Начать заново», чтобы сыграть ещё раз.';
  if (game.stage === 'entrance') {
    if (command === 'сундук') game.stage = 'chest';
    else if (command === 'проход') game.stage = 'tunnel';
    else return scenes.entrance;
  } else if (game.stage === 'chest') {
    if (command === 'взять меч') { game.inventory.push('меч'); game.stage = 'tunnel'; }
    else if (command === 'оставить') game.stage = 'tunnel';
    else return scenes.chest;
  } else if (game.stage === 'tunnel') {
    if (command === 'зал') game.stage = 'monster';
    else if (command === 'лаз') { game.stage = 'end'; game.outcome = 'Победа: ты выбрался через лаз.'; return game.outcome + ' Напиши «Начать заново», чтобы сыграть ещё.'; }
    else return scenes.tunnel;
  } else if (game.stage === 'monster') {
    if (command === 'бежать') { game.stage = 'tunnel'; return 'Ты вернулся к развилке. ' + scenes.tunnel; }
    if (command !== 'сражаться') return scenes.monster;
    game.stage = 'end';
    game.outcome = game.inventory.includes('меч') ? 'Победа: меч помог одолеть монстра, и ты нашёл выход.' : 'Поражение: без меча монстра не победить.';
    return game.outcome + ' Напиши «Начать заново», чтобы сыграть ещё.';
  }
  return scenes[game.stage];
}
module.exports = { play };
