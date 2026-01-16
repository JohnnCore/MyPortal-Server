// models/issue/issue.js
const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Issue = sequelize.define(
  'Issue',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    key: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
      validate: {
        len: [1, 20],
      },
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        len: [1, 255],
      },
    },
    description: {
      type: DataTypes.TEXT,
      validate: {
        len: [0, 10000],
      },
    },
    assigneeId: {
      type: DataTypes.INTEGER, // userId
      allowNull: true,
    },
    projectId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    typeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    statusId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    priorityId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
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
    timestamps: true,
    tableName: 'Issues',
    indexes: [
      // Composite index for kanban board queries (status + order within project)
      {
        name: 'idx_issues_project_status_order',
        fields: ['projectId', 'statusId', 'order'],
      },
      // Index for listing issues by project sorted by date
      {
        name: 'idx_issues_project_created',
        fields: ['projectId', 'createdAt'],
      },
      // Index for finding issues assigned to a user
      {
        name: 'idx_issues_assignee',
        fields: ['assigneeId'],
      },
      // Index for finding issues by priority within a project
      {
        name: 'idx_issues_project_priority',
        fields: ['projectId', 'priorityId'],
      },
    ],
  }
);

module.exports = Issue;
