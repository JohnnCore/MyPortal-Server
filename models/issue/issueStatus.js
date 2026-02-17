const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const IssueStatus = sequelize.define(
  'IssueStatus',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    order: { type: DataTypes.INTEGER, defaultValue: 0 },
    projectId: { type: DataTypes.INTEGER, allowNull: false },
    createdBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    updatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    indexes: [
      {
        unique: true,
        fields: ['name', 'projectId'], // unique per project
      },
    ],
  }
);

module.exports = IssueStatus;
