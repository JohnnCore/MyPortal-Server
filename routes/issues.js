const express = require('express');
const {
  getIssues,
  createIssue,
  updateIssue,
  moveIssue,
  getIssue,
  createComment,
  getComments,
} = require('../controllers/issuesController');

const projectMember = require('../middleware/projectMember');
const {
  createIssueValidators,
  updateIssueValidators,
  moveIssueValidators,
  issueIdParamValidator,
  projectIdInParamsValidator,
  paginationValidators,
  issueFilterValidators,
  createCommentValidators,
} = require('../middleware/validators');
const router = express.Router();

// ============================================
// Issue Routes - Project-scoped issues
// Base path: /api/issues
// Note: authMiddleware is already applied in routes/index.js
// ============================================

// GET /api/issues/projects/:projectId - List all issues in a project
router.get(
  '/projects/:projectId',
  projectIdInParamsValidator,
  paginationValidators,
  issueFilterValidators,
  projectMember,
  getIssues
);

// POST /api/issues/projects/:projectId - Create a new issue
router.post('/projects/:projectId', createIssueValidators, projectMember, createIssue);

// GET /api/issues/projects/:projectId/:id - Get a single issue
router.get('/projects/:projectId/:id', issueIdParamValidator, projectMember, getIssue);

// PUT /api/issues/projects/:projectId/:id - Update an issue
router.put('/projects/:projectId/:id', updateIssueValidators, projectMember, updateIssue);

// POST /api/issues/reorder - Reorder/move issues (special action)
router.post('/projects/:projectId/reorder', moveIssueValidators, projectMember, moveIssue);

// ============================================
// Comment Routes - Nested under issues
// Note: projectId is required for authorization via projectMember middleware
// ============================================

// POST /api/issues/:id/comments - Create a comment
router.post(
  '/projects/:projectId/:issueId/comments',
  createCommentValidators,
  projectMember,
  createComment
);

// GET /api/issues/:id/comments - Get comments for an issue
router.get(
  '/projects/:projectId/:issueId/comments',
  paginationValidators,
  projectMember,
  getComments
);

// ============================================
// Legacy routes (deprecated - for backward compatibility)
// These routes will be removed in a future version
// ============================================

/**
 * Middleware to add deprecation headers to responses
 */
const deprecationMiddleware = (successorPath) => (req, res, next) => {
  res.set('Deprecation', 'true');
  res.set('Sunset', 'Sat, 01 Jun 2026 00:00:00 GMT'); // Give 6 months notice
  res.set('Link', `<${successorPath}>; rel="successor-version"`);
  next();
};

router.get(
  '/:projectId',
  deprecationMiddleware('/api/v1/issues/projects/:projectId'),
  projectIdInParamsValidator,
  paginationValidators,
  projectMember,
  getIssues
);
router.get(
  '/:id/project/:projectId',
  deprecationMiddleware('/api/v1/issues/projects/:projectId/:id'),
  issueIdParamValidator,
  projectMember,
  getIssue
);
router.post(
  '/projects/:projectId',
  deprecationMiddleware('/api/v1/issues/projects/:projectId'),
  createIssueValidators,
  projectMember,
  createIssue
);

module.exports = router;
