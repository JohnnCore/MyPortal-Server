const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const ProjectInvite = sequelize.define('ProjectInvite', {
  token: { type: DataTypes.STRING, allowNull: false, unique: true },
  email: { type: DataTypes.STRING, allowNull: true },
  projectId: { type: DataTypes.INTEGER, allowNull: false },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  maxUses: { type: DataTypes.INTEGER, allowNull: true },
  usesCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  used: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  createdBy: { type: DataTypes.INTEGER, allowNull: true },
  usedBy: { type: DataTypes.INTEGER, allowNull: true },
});

module.exports = ProjectInvite;
