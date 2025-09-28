const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");
const IssueType = require("./issueType");
const IssueStatus = require("./issueStatus");
const IssuePriority = require("./issuePriority");
const Project = require("../project/project");

const Issue = sequelize.define(
  "Issue",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    key: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
    },
    tags: {
      type: DataTypes.JSON, // stores array of strings
      defaultValue: [],
    },
    assignee: {
      type: DataTypes.INTEGER, // references User
    },
    reporter: {
      type: DataTypes.INTEGER, // references User
      allowNull: false,
    },
  },
  {
    timestamps: true,
  }
);

// Associations
Issue.belongsTo(IssueType, { foreignKey: "typeId", as: "type" });
Issue.belongsTo(IssueStatus, { foreignKey: "statusId", as: "status" });
Issue.belongsTo(IssuePriority, { foreignKey: "priorityId", as: "priority" });
Issue.belongsTo(Project, { foreignKey: "projectId", as: "project" });

module.exports = Issue;
