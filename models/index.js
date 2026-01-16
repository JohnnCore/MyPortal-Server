/**
 * Model Index - Central hub for all Sequelize models and associations
 * This file initializes all models and defines their relationships
 */

const sequelize = require('../config/database');

// Core models
const Project = require('./project/project');
const Tag = require('./tag/tag');
const Issue = require('./issue/issue');
const IssueType = require('./issue/issueType');
const IssueStatus = require('./issue/issueStatus');
const Priority = require('./issue/issuePriority');
const User = require('../models/users/users');
const IssueComment = require('./issue/issueComment');
const ProjectInvite = require('./project/projectInvite');

// ================================
// 🔹 Project-based Associations
// ================================

// --- Project <-> Issues ---
Project.hasMany(Issue, {
  foreignKey: 'projectId',
  as: 'issues',
  onDelete: 'CASCADE',
});
Issue.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// --- Project <-> Tags ---
Project.hasMany(Tag, {
  foreignKey: 'projectId',
  as: 'tags',
  onDelete: 'CASCADE',
});
Tag.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// --- Project <-> Issue Types ---
Project.hasMany(IssueType, {
  foreignKey: 'projectId',
  as: 'issueTypes',
  onDelete: 'CASCADE',
});
IssueType.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// --- Project <-> Issue Statuses ---
Project.hasMany(IssueStatus, {
  foreignKey: 'projectId',
  as: 'issueStatuses',
  onDelete: 'CASCADE',
});
IssueStatus.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// --- Project <-> Priorities ---
Project.hasMany(Priority, {
  foreignKey: 'projectId',
  as: 'priorities',
  onDelete: 'CASCADE',
});
Priority.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// --- Project <-> Lead (User) ---
// `leadId` on Project references the creating/lead User
Project.belongsTo(User, { foreignKey: 'leadId', as: 'leadUser' });
User.hasMany(Project, { foreignKey: 'leadId', as: 'ledProjects' });

// --- Project <-> Members (many-to-many) ---
// Users invited to a project will be associated via the `ProjectMembers` join table
Project.belongsToMany(User, { through: 'ProjectMembers', as: 'members' });
User.belongsToMany(Project, {
  through: 'ProjectMembers',
  as: 'memberProjects',
});

Project.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
User.hasMany(Project, { foreignKey: 'createdBy', as: 'createdProjects' });
Project.belongsTo(User, { foreignKey: 'updatedBy', as: 'updaterUser' });
User.hasMany(Project, { foreignKey: 'updatedBy', as: 'updatedProjects' });
// ================================
// 🔹 Issue-based Associations
// ================================

// Issue <-> Type / Status / Priority
Issue.belongsTo(IssueType, { foreignKey: 'typeId', as: 'type' });
Issue.belongsTo(IssueStatus, { foreignKey: 'statusId', as: 'status' });
Issue.belongsTo(Priority, { foreignKey: 'priorityId', as: 'priority' });

// Issue <-> Tags (many-to-many)
Issue.belongsToMany(Tag, { through: 'IssueTags', as: 'tags' });
Tag.belongsToMany(Issue, { through: 'IssueTags', as: 'issues' });

Tag.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
User.hasMany(Tag, { foreignKey: 'createdBy', as: 'createdTags' });
Tag.belongsTo(User, { foreignKey: 'updatedBy', as: 'updaterUser' });
User.hasMany(Tag, { foreignKey: 'updatedBy', as: 'updatedTags' });

// Project invites
Project.hasMany(ProjectInvite, {
  foreignKey: 'projectId',
  as: 'invites',
  onDelete: 'CASCADE',
});
ProjectInvite.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });
ProjectInvite.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
ProjectInvite.belongsTo(User, { foreignKey: 'usedBy', as: 'usedUser' });

// --- IssueType created/updated by User + reverse relation to Issue
IssueType.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
User.hasMany(IssueType, { foreignKey: 'createdBy', as: 'createdIssueTypes' });
IssueType.belongsTo(User, { foreignKey: 'updatedBy', as: 'updaterUser' });
User.hasMany(IssueType, { foreignKey: 'updatedBy', as: 'updatedIssueTypes' });
IssueType.hasMany(Issue, { foreignKey: 'typeId', as: 'issues' });

// --- IssueStatus created/updated by User + reverse relation to Issue
IssueStatus.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
User.hasMany(IssueStatus, {
  foreignKey: 'createdBy',
  as: 'createdIssueStatuses',
});
IssueStatus.belongsTo(User, { foreignKey: 'updatedBy', as: 'updaterUser' });
User.hasMany(IssueStatus, {
  foreignKey: 'updatedBy',
  as: 'updatedIssueStatuses',
});
IssueStatus.hasMany(Issue, { foreignKey: 'statusId', as: 'issues' });

// --- Priority created/updated by User + reverse relation to Issue
Priority.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
User.hasMany(Priority, { foreignKey: 'createdBy', as: 'createdPriorities' });
Priority.belongsTo(User, { foreignKey: 'updatedBy', as: 'updaterUser' });
User.hasMany(Priority, { foreignKey: 'updatedBy', as: 'updatedPriorities' });
Priority.hasMany(Issue, { foreignKey: 'priorityId', as: 'issues' });

// Issue <-> User (assignee and reporter)
Issue.belongsTo(User, { foreignKey: 'assigneeId', as: 'assigneeUser' });
User.hasMany(Issue, { foreignKey: 'assigneeId', as: 'assignedIssues' });

Issue.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
User.hasMany(Issue, { foreignKey: 'createdBy', as: 'createdIssues' });
Issue.belongsTo(User, { foreignKey: 'updatedBy', as: 'updaterUser' });
User.hasMany(Issue, { foreignKey: 'updatedBy', as: 'updatedIssues' });

// IssueComment <-> Issue
Issue.hasMany(IssueComment, {
  foreignKey: 'issueId',
  as: 'comments',
  onDelete: 'CASCADE',
});
IssueComment.belongsTo(Issue, { foreignKey: 'issueId', as: 'issue' });

// IssueComment <-> User
User.hasMany(IssueComment, {
  foreignKey: 'userId',
  as: 'comments',
  onDelete: 'CASCADE',
});
IssueComment.belongsTo(User, { foreignKey: 'userId', as: 'user' });

IssueComment.belongsTo(User, { foreignKey: 'createdBy', as: 'creatorUser' });
User.hasMany(IssueComment, {
  foreignKey: 'createdBy',
  as: 'createdIssueComments',
});
IssueComment.belongsTo(User, { foreignKey: 'updatedBy', as: 'updaterUser' });
User.hasMany(IssueComment, {
  foreignKey: 'updatedBy',
  as: 'updatedIssueComments',
});

module.exports = {
  sequelize,
  Project,
  Tag,
  Issue,
  IssueType,
  IssueStatus,
  Priority,
  User,
  IssueComment,
  ProjectInvite,
};
