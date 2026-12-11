function getReply(text, now = new Date()) {
  const command = (text || '').trim().toLocaleLowerCase('ru-RU');
  switch (command) {
    case 'привет': return 'Привет! Напиши «Помощь», чтобы узнать мои команды.';
    case 'помощь': return 'Доступные команды: Привет, Помощь, Время, Кто ты?';
    case 'время': return `Сейчас ${now.toLocaleTimeString('ru-RU')}`;
    case 'кто ты':
    case 'кто ты?': return 'Я простой бот-автоответчик сообщества ВКонтакте.';
    default: return 'Команда не найдена. Напиши «Помощь», чтобы увидеть список команд.';
  }
}
module.exports = { getReply };
