const sequelize = require("./config/database");
const IssueType = require("./models/issue/issueType");
const IssueStatus = require("./models/issue/issueStatus");
const Priority = require("./models/issue/issuePriority");
const Project = require("./models/project/project");

async function seed() {
  try {
    // Reset DB and create tables
    await sequelize.sync({ force: true });

    console.log("Database synced ✅");

    // Insert Issue Types
    const issueTypes = ["bug", "task", "story", "epic"];
    await Promise.all(issueTypes.map((t) => IssueType.create({ name: t })));
    console.log("✅ IssueTypes seeded");

    // Insert Issue Statuses
    const issueStatuses = ["todo", "in_progress", "review", "done"];
    await Promise.all(
      issueStatuses.map((s) => IssueStatus.create({ name: s }))
    );
    console.log("✅ IssueStatuses seeded");

    // Insert Priorities
    const priorities = ["low", "medium", "high", "critical"];
    await Promise.all(priorities.map((p) => Priority.create({ name: p })));
    console.log("✅ Priorities seeded");

    const projects = [
      { name: "Authentication Service", key: "AUTH", lead: 1 },
      { name: "Frontend UI", key: "UI", lead: 2 },
      { name: "Backend API", key: "API", lead: 3 },
      { name: "Mobile App", key: "MOB", lead: 4 },
    ];

    await Promise.all(projects.map((proj) => Project.create(proj)));
    console.log("✅ Projects seeded");

    console.log("🌱 Seeding completed successfully!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Seeding failed:", err);
    process.exit(1);
  }
}

seed();
