const { labels, keyboard } = require('../keyboards');
const pages = new Map();
function readAction(payload) {
  try {
    const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
    return typeof data?.menu === 'string' ? data.menu.toLowerCase() : '';
  } catch { return ''; }
}
function handleMessage(userId, message) {
  const action = readAction(message.payload);
  let page = pages.get(userId) || 'main';
  if (action === 'main' || Object.hasOwn(labels, action)) page = action;
  pages.set(userId, page);
  const text = page === 'main' ? 'Главное меню. Выбери раздел кнопкой.' : `Раздел «${labels[page]}». Чтобы вернуться, нажми «Назад».`;
  return { text, keyboard: keyboard(page) };
}
module.exports = { handleMessage };
