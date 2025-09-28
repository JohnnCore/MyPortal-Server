const Issue = require("../models/issue/issue");
const IssueType = require("../models/issue/issueType");
const IssueStatus = require("../models/issue/issueStatus");
const IssuePriority = require("../models/issue/issuePriority");
const Project = require("../models/project/project");
const mockIssues = [
  {
    id: 1,
    projectId: 101,
    type: "Bug",
    key: "PROJ-001",
    summary: "User unable to log in",
    description:
      "Users are experiencing login issues where the system fails to authenticate them.",
    status: "Open",
    priority: "High",
    tags: ["authentication", "login", "critical"],
    assignee: 3,
    reporter: 5,
    createdAt: "2025-09-01T12:34:56Z",
    updatedAt: "2025-09-01T12:45:00Z",
  },
  {
    id: 2,
    projectId: 102,
    type: "Task",
    key: "PROJ-002",
    summary: "Design homepage UI",
    description: "Create a high-fidelity design for the homepage layout.",
    status: "In Progress",
    priority: "Medium",
    tags: ["UI", "design", "frontend"],
    assignee: 2,
    reporter: 6,
    createdAt: "2025-09-05T08:20:10Z",
    updatedAt: "2025-09-06T09:25:30Z",
  },
  {
    id: 3,
    projectId: 103,
    type: "Story",
    key: "PROJ-003",
    summary: "Implement user profile page",
    description: "Build a user profile page with editable fields and settings.",
    status: "Closed",
    priority: "Low",
    tags: ["frontend", "user-profile", "low-priority"],
    assignee: 7,
    reporter: 4,
    createdAt: "2025-08-20T10:15:00Z",
    updatedAt: "2025-09-01T16:45:25Z",
  },
  {
    id: 4,
    projectId: 104,
    type: "Bug",
    key: "PROJ-004",
    summary: "API response delay",
    description:
      "The API takes more than 5 seconds to respond during peak usage.",
    status: "Open",
    priority: "Critical",
    tags: ["api", "performance", "urgent"],
    assignee: 8,
    reporter: 2,
    createdAt: "2025-09-10T15:50:00Z",
    updatedAt: "2025-09-12T13:20:30Z",
  },
  {
    id: 5,
    projectId: 105,
    type: "Task",
    key: "PROJ-005",
    summary: "Update documentation",
    description:
      "Revise the API documentation to reflect recent changes in endpoints.",
    status: "To Do",
    priority: "Medium",
    tags: ["documentation", "api", "writing"],
    assignee: 6,
    reporter: 1,
    createdAt: "2025-09-12T17:30:05Z",
    updatedAt: "2025-09-12T17:30:05Z",
  },
];

exports.getIssues = async (req, res, next) => {
  try {
    const issues = await Issue.findAll({
      include: ["type", "status", "priority", "project"], // associations
      order: [["createdAt", "DESC"]], // newest first
    });

    res.json({ data: issues, total: issues.length });
  } catch (err) {
    next(err);
  }
};

exports.getIssue = (req, res) => {
  res.json({ data: mockIssues, total: mockIssues.length });
  // res.status(400).json({ message: "Not" });
};

exports.createIssue = async (req, res, next) => {
  try {
    const {
      projectId,
      title,
      description,
      tags,
      assignee,
      reporter,
      typeId,
      statusId,
      priorityId,
    } = req.body;

    // Validate foreign keys exist
    const [type, status, priority, project] = await Promise.all([
      IssueType.findByPk(typeId),
      IssueStatus.findByPk(statusId),
      IssuePriority.findByPk(priorityId),
      Project.findByPk(1),
    ]);

    if (!type) return res.status(400).json({ message: "Invalid typeId" });
    if (!status) return res.status(400).json({ message: "Invalid statusId" });
    if (!priority)
      return res.status(400).json({ message: "Invalid priorityId" });
    if (!project) return res.status(400).json({ message: "Invalid projectId" });

    const key = `${project.key}-${Math.floor(1000 + Math.random() * 9000)}`; // e.g. PROJ-1234

    const issue = await Issue.create({
      projectId: 1,
      key,
      title,
      description,
      tags,
      assignee,
      reporter,
      typeId,
      statusId,
      priorityId,
    });

    const fullIssue = await Issue.findByPk(issue.id, {
      include: ["type", "status", "priority"],
    });

    res.status(201).json(fullIssue);
  } catch (err) {
    // console.log(err);

    next(err);
  }
};
