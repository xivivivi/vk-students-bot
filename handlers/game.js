const { play } = require('../services/gameService');
const { getReply } = require('./commands');
function handleMessage(userId, text) {
  const answer = play(userId, text);
  if (answer !== null) return answer;
  if ((text || '').trim().toLocaleLowerCase('ru-RU') === 'помощь') {
    return 'Команды: Привет, Помощь, Время, Кто ты?, Начать игру, Инвентарь, Статус, Начать заново.';
  }
  return getReply(text);
}
module.exports = { handleMessage };
