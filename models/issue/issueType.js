// models/issue/issueType.js
const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const IssueType = sequelize.define(
  'IssueType',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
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

module.exports = IssueType;
