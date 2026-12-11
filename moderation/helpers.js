function targetFrom(message) {
  if (message.reply_message?.from_id > 0) return message.reply_message.from_id;
  const text = String(message.text || '');
  const match = text.match(/\[id(\d+)\|[^\]]+\]|(?:^|\s)@?id(\d+)(?=\s|$)|(?:^|\s)(\d+)(?=\s|$)/i);
  return match ? Number(match[1] || match[2] || match[3]) : null;
}
module.exports = { targetFrom };
