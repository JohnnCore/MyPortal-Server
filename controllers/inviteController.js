const { inviteService } = require('../services');
const { logger } = require('../lib/logger');

// Create an invite for a project
exports.createInvite = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const { email = null, expiresDays = 7, maxUses = 1 } = req.body;

    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }

    // Check authorization using service
    const { allowed, project, error } = await inviteService.canManageInvites(
      projectId,
      req.user?.id
    );

    if (!project) {
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: error || 'Project not found' },
      });
    }

    if (!allowed) {
      return res.status(403).json({
        status: 'error',
        error: { code: 403, message: 'Not authorized' },
      });
    }

    // Create invite using service
    const invite = await inviteService.createInvite({
      projectId,
      email,
      expiresDays,
      maxUses,
      createdBy: req.user?.id,
    });

    logger.info('Project invite created', {
      projectId,
      inviteId: invite.id,
      createdBy: req.user?.id,
    });

    res.status(201).json({
      status: 'success',
      data: {
        id: invite.id,
        token: invite.token,
        expiresAt: invite.expiresAt,
        maxUses: invite.maxUses,
      },
    });
  } catch (err) {
    logger.error('Failed to create invite', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

// Accept an invite token
exports.acceptInvite = async (req, res, next) => {
  try {
    const { token } = req.params;
    if (!token) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing token' },
      });
    }

    // Find invite by token
    const invite = await inviteService.findByToken(token);
    logger.debug('Invite fetched for token', {
      token,
      inviteId: invite?.id,
    });

    // Validate invite
    const validation = inviteService.validateInvite(invite, req.user?.email);
    if (!validation.valid) {
      const statusCode = !invite ? 404 : 400;
      return res.status(statusCode).json({
        status: 'error',
        error: { code: statusCode, message: validation.error },
      });
    }

    // Accept the invite
    const { success, project, error } = await inviteService.acceptInvite(invite, req.user?.id);

    if (!success) {
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: error || 'Failed to accept invite' },
      });
    }

    logger.info('User accepted project invite', {
      userId: req.user?.id,
      projectId: project.id,
      inviteId: invite.id,
    });

    res.json({
      status: 'success',
      message: 'Joined project',
      data: { projectId: project.id },
    });
  } catch (err) {
    logger.error('Failed to accept invite', {
      token: req.params.token,
      userId: req.user?.id,
      error: err.message,
    });
    next(err);
  }
};

// List invites for a project
exports.listInvites = async (req, res, next) => {
  try {
    const { projectId } = req.params;

    // Check authorization
    const { project, error } = await inviteService.canManageInvites(projectId, req.user?.id);

    if (!project) {
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: error || 'Project not found' },
      });
    }

    const invites = await inviteService.listInvites(projectId);

    res.json({ status: 'success', data: invites });
  } catch (err) {
    logger.error('Failed to list invites', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};
