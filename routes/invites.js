const express = require('express');
const router = express.Router();
const inviteController = require('../controllers/inviteController');
const { projectIdInParamsValidator } = require('../middleware/validators');

// ============================================
// Invite Routes - Project invitations management
// Base path: /api/invites
// Note: authMiddleware is already applied in routes/index.js
// ============================================

// POST /api/invites/projects/:projectId - Create an invite for a project
router.post('/projects/:projectId', projectIdInParamsValidator, inviteController.createInvite);

// GET /api/invites/projects/:projectId - List invites for a project
router.get('/projects/:projectId', projectIdInParamsValidator, inviteController.listInvites);

// POST /api/invites/accept/:token - Accept an invite using token
router.post('/accept/:token', inviteController.acceptInvite);

// ============================================
// Legacy routes (deprecated - for backward compatibility)
// TODO: Remove after frontend migration
// ============================================
router.post('/projects/accept/:token', inviteController.acceptInvite);

module.exports = router;
