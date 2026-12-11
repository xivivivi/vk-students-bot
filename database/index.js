const { Sequelize, DataTypes } = require('sequelize');
const fs = require('node:fs');
const path = require('node:path');
const storage = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'moderation.sqlite');
if (storage !== ':memory:') fs.mkdirSync(path.dirname(storage), { recursive: true });
const db = new Sequelize({ dialect: 'sqlite', storage, logging: false });
const User = db.define('users', {
  peerId: { type: DataTypes.BIGINT, allowNull: false },
  vkId: { type: DataTypes.BIGINT, allowNull: false },
}, { indexes: [{ unique: true, fields: ['peerId', 'vkId'] }] });
const Role = db.define('roles', {
  peerId: { type: DataTypes.BIGINT, allowNull: false }, vkId: { type: DataTypes.BIGINT, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false, defaultValue: 'user' },
}, { indexes: [{ unique: true, fields: ['peerId', 'vkId'] }] });
const Warning = db.define('warnings', {
  peerId: { type: DataTypes.BIGINT, allowNull: false }, vkId: { type: DataTypes.BIGINT, allowNull: false }, actorId: DataTypes.BIGINT,
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }, reason: DataTypes.STRING,
});
const Mute = db.define('mutes', {
  peerId: { type: DataTypes.BIGINT, allowNull: false }, vkId: { type: DataTypes.BIGINT, allowNull: false }, actorId: DataTypes.BIGINT,
  active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }, until: { type: DataTypes.DATE, allowNull: false },
});
const Log = db.define('logs', {
  peerId: { type: DataTypes.BIGINT, allowNull: false }, actorId: DataTypes.BIGINT, targetId: DataTypes.BIGINT,
  action: { type: DataTypes.STRING, allowNull: false }, details: DataTypes.TEXT,
});
module.exports = { db, User, Role, Warning, Mute, Log };
