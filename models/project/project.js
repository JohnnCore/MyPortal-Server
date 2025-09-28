const { DataTypes } = require("sequelize");
const sequelize = require("../../config/database");

const Project = sequelize.define(
  "Project",
  {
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
    key: {
      type: DataTypes.STRING(10), // short project key like "PROJ"
      unique: true,
      allowNull: false,
    },
    lead: {
      type: DataTypes.INTEGER, // userId (foreign key to User)
      allowNull: false,
    },
  },
  {
    timestamps: true, // adds createdAt, updatedAt
  }
);

module.exports = Project;

// Project.belongsTo(User, { as: "LeadUser", foreignKey: "lead" });
// User.hasMany(Project, { as: "LeadingProjects", foreignKey: "lead" });
