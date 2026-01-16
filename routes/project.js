const express = require('express');
const {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  getProjectMembers,
} = require('../controllers/projectController');
const projectMember = require('../middleware/projectMember');
const {
  createProjectValidators,
  updateProjectValidators,
  projectIdParamValidator,
  projectIdInParamsValidator,
  paginationValidators,
} = require('../middleware/validators');

const router = express.Router();

// ============================================
// Project Routes - Project management
// Base path: /api/projects
// Note: authMiddleware is already applied in routes/index.js
// ============================================

// GET /api/projects - List all projects for current user
router.get('/', paginationValidators, getProjects);

// POST /api/projects - Create a new project
router.post('/', createProjectValidators, createProject);

// GET /api/projects/:id - Get a single project
router.get('/:id', projectIdParamValidator, projectMember, getProject);

// PUT /api/projects/:id - Update a project
router.put('/:id', updateProjectValidators, projectMember, updateProject);

// DELETE /api/projects/:id - Delete a project
router.delete('/:id', projectIdParamValidator, projectMember, deleteProject);

// GET /api/projects/:projectId/members - Get project members
router.get('/:projectId/members', projectIdInParamsValidator, projectMember, getProjectMembers);

// ============================================
// Legacy routes (deprecated - for backward compatibility)
// TODO: Remove after frontend migration
// ============================================
router.post('/create', projectMember, createProjectValidators, createProject);
router.get('/members/:projectId', projectIdInParamsValidator, projectMember, getProjectMembers);

module.exports = router;
