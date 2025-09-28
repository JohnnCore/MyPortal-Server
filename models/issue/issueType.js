const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const IssueType = sequelize.define("IssueType", {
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

module.exports = IssueType;
