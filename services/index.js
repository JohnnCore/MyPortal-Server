/**
 * Service Layer Index
 * Initializes and exports all service instances
 */

const models = require('../models');

// Import service classes
const IssueService = require('./issueService');
const ProjectService = require('./projectService');
const AuthService = require('./authService');
const InviteService = require('./inviteService');
const MetaService = require('./metaService');
const TagService = require('./tagService');
const CommentService = require('./commentService');

// Create service instances with injected models
const issueService = new IssueService(models);
const projectService = new ProjectService(models);
const authService = new AuthService(models);
const inviteService = new InviteService(models);
const metaService = new MetaService(models);
// Initialize tagService first so it can be injected into issueService
const tagService = new TagService(models);

// Inject tagService into issueService so issueService delegates tag
// resolution/creation to a single source of truth.
issueService.tagService = tagService;

const commentService = new CommentService(models);

module.exports = {
  // Service instances (ready to use)
  issueService,
  projectService,
  authService,
  inviteService,
  metaService,
  tagService,
  commentService,

  // Export classes for testing with mocked dependencies
  IssueService,
  ProjectService,
  AuthService,
  InviteService,
  MetaService,
  TagService,
  CommentService,
};
