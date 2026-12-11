const labels = { courses: 'Курсы', news: 'Новости', profile: 'Профиль', settings: 'Настройки' };
function button(label, action, color = 'primary') {
  return { action: { type: 'text', label, payload: JSON.stringify({ menu: action }) }, color };
}
function keyboard(page) {
  const buttons = page === 'main'
    ? [[button('Курсы', 'courses'), button('Новости', 'news')], [button('Профиль', 'profile'), button('Настройки', 'settings')]]
    : [[button('Назад', 'main', 'secondary')]];
  return { one_time: false, buttons };
}
module.exports = { labels, keyboard };
