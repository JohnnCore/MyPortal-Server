const { Project } = require('../models');

// Middleware to ensure the authenticated user is a member (or lead/creator) of the project
module.exports = async function projectMember(req, res, next) {
  try {
    const user = req.user;
    if (!user)
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Authentication required' },
      });

    // Determine project id only from route params.
    // Prefer routes that use a dedicated `:projectId` param. The generic `:id` param
    // is supported only for routes where `:id` is known to refer to a project
    // identifier. Do NOT trust `req.body.projectId` for authorization checks because
    // an attacker can override the path-based id by sending a crafted body.
    const { projectId: routeProjectId, id: routeId } = req.params || {};

    const projectId = routeProjectId ?? routeId;

    if (projectId === undefined)
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });

    const project = await Project.findByPk(projectId);

    if (!project)
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: 'Project not found' },
      });

    // Allow lead or creator
    if (project.leadId === user.id || project.createdBy === user.id) return next();

    // Check membership via join table
    const members = await project.getMembers({ where: { id: user.id } });
    if (Array.isArray(members) && members.length > 0) return next();

    return res.status(403).json({
      status: 'error',
      error: { code: 403, message: 'User is not a member of this project' },
    });
  } catch (err) {
    next(err);
  }
};
