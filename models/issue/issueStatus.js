const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const IssueStatus = sequelize.define("IssueStatus", {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false,
  },
});

module.exports = IssueStatus;
