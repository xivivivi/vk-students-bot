const fs = require('node:fs');
const path = require('node:path');

function createMessageHistory(file = path.join(__dirname, '..', 'data', 'messages.json')) {
  let messages = {};
  try {
    messages = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temporary = `${file}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(messages), { mode: 0o600 });
    fs.renameSync(temporary, file);
  }
  return {
    add(peer, id) {
      if (peer <= 2000000000 || !Number.isInteger(id) || id <= 0) return;
      const ids = messages[peer] || [];
      if (!ids.includes(id)) ids.push(id);
      messages[peer] = ids.sort((a, b) => a - b).slice(-100);
      save();
    },
    latest(peer, count) { return (messages[peer] || []).slice(-count).reverse(); },
    remove(peer, id) {
      messages[peer] = (messages[peer] || []).filter(item => item !== id);
      save();
    },
  };
}
module.exports = { createMessageHistory };
