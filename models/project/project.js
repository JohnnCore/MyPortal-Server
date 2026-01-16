const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');

const Project = sequelize.define(
  'Project',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: {
      type: DataTypes.STRING(100),
      unique: true,
      allowNull: false,
      validate: {
        len: [1, 100],
      },
    },
    key: {
      type: DataTypes.STRING(10),
      unique: true,
      allowNull: false,
      validate: {
        len: [1, 10],
        is: /^[A-Z0-9]+$/,
      },
    },
    // `leadId` stores the id of the user who created/leads the project
    leadId: { type: DataTypes.INTEGER, allowNull: false },
    createdBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    updatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  { timestamps: true }
);

module.exports = Project;
