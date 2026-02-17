const express = require('express');
const {
  getIssueTypes,
  getIssueStatuses,
  renameIssueStatuses,
  getIssuePriorities,
  createIssueStatus,
  reorderStatus,
} = require('../controllers/metaController');

const { getProjectTags, createProjectTag } = require('../controllers/tagController');
const { projectIdInParamsValidator, reorderStatusValidators } = require('../middleware/validators');

const router = express.Router();

// ============================================
// Meta Routes - Project-scoped metadata
// Base path: /api/meta
// ============================================

// Issue Types
// GET /api/meta/projects/:projectId/types
router.get('/projects/:projectId/types', projectIdInParamsValidator, getIssueTypes);

// Issue Statuses
// GET /api/meta/projects/:projectId/statuses
router.get('/projects/:projectId/statuses', projectIdInParamsValidator, getIssueStatuses);
// POST /api/meta/projects/:projectId/statuses
router.post('/projects/:projectId/statuses', projectIdInParamsValidator, createIssueStatus);
// PUT /api/meta/projects/:projectId/statuses/:statusId
router.put('/projects/:projectId/statuses', projectIdInParamsValidator, renameIssueStatuses);
// POST /api/meta/projects/:projectId/statuses/reorder - Reorder statuses
router.post(
  '/projects/:projectId/statuses/reorder',
  projectIdInParamsValidator,
  reorderStatusValidators,
  reorderStatus
);

// Priorities
// GET /api/meta/projects/:projectId/priorities
router.get('/projects/:projectId/priorities', projectIdInParamsValidator, getIssuePriorities);

// Tags
// GET /api/meta/projects/:projectId/tags
router.get('/projects/:projectId/tags', projectIdInParamsValidator, getProjectTags);
// POST /api/meta/projects/:projectId/tags
router.post('/projects/:projectId/tags', projectIdInParamsValidator, createProjectTag);

// ============================================
// Legacy routes (deprecated - for backward compatibility)
// TODO: Remove after frontend migration
// ============================================
router.get('/types/:projectId', getIssueTypes);
router.get('/statuses/:projectId', getIssueStatuses);
router.post('/statuses/create/:projectId', createIssueStatus);
router.get('/priorities/:projectId', getIssuePriorities);
router.get('/tags/:projectId', getProjectTags);

module.exports = router;
