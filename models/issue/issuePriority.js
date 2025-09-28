const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const Priority = sequelize.define("Priority", {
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

module.exports = Priority;
