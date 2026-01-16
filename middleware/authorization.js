/**
 * Role-Based Access Control (RBAC) Middleware
 *
 * Provides authorization middleware for protecting routes based on:
 * - User roles (admin, member, etc.)
 * - Project membership
 * - Resource ownership
 */

const { logger } = require('../lib/logger');

/**
 * User roles enum
 */
const ROLES = {
  ADMIN: 'admin',
  PROJECT_LEAD: 'project_lead',
  MEMBER: 'member',
  VIEWER: 'viewer',
};

/**
 * Permission levels (lower = more permissions)
 */
const ROLE_LEVELS = {
  [ROLES.ADMIN]: 0,
  [ROLES.PROJECT_LEAD]: 1,
  [ROLES.MEMBER]: 2,
  [ROLES.VIEWER]: 3,
};

/**
 * Check if user has required role
 *
 * @param {...string} allowedRoles - Roles that are allowed access
 * @returns {Function} Express middleware
 *
 * @example
 * router.delete('/users/:id', requireRole('admin'), deleteUser);
 * router.post('/projects', requireRole('admin', 'project_lead'), createProject);
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Authentication required' },
      });
    }

    const userRole = req.user.role || ROLES.MEMBER;

    if (!allowedRoles.includes(userRole)) {
      logger.warn('Access denied - insufficient role', {
        userId: req.user.id,
        userRole,
        requiredRoles: allowedRoles,
        path: req.path,
      });

      return res.status(403).json({
        status: 'error',
        error: { code: 403, message: 'Insufficient permissions' },
      });
    }

    next();
  };
}

/**
 * Check if user has at least the specified role level
 *
 * @param {string} minimumRole - Minimum role required
 * @returns {Function} Express middleware
 *
 * @example
 * // Allows admin and project_lead (not member or viewer)
 * router.put('/projects/:id', requireRoleLevel('project_lead'), updateProject);
 */
function requireRoleLevel(minimumRole) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Authentication required' },
      });
    }

    const userRole = req.user.role || ROLES.MEMBER;
    const userLevel = ROLE_LEVELS[userRole] ?? 999;
    const requiredLevel = ROLE_LEVELS[minimumRole] ?? 0;

    if (userLevel > requiredLevel) {
      logger.warn('Access denied - insufficient role level', {
        userId: req.user.id,
        userRole,
        minimumRole,
        path: req.path,
      });

      return res.status(403).json({
        status: 'error',
        error: { code: 403, message: 'Insufficient permissions' },
      });
    }

    next();
  };
}

/**
 * Check if user owns the resource or is admin
 *
 * @param {Function} getOwnerId - Function to extract owner ID from request
 * @returns {Function} Express middleware
 *
 * @example
 * router.put('/users/:id', requireOwnership(req => req.params.id), updateUser);
 */
function requireOwnership(getOwnerId) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Authentication required' },
      });
    }

    // Admins can access any resource
    if (req.user.role === ROLES.ADMIN) {
      return next();
    }

    try {
      const ownerId = await getOwnerId(req);

      if (String(req.user.id) !== String(ownerId)) {
        logger.warn('Access denied - not resource owner', {
          userId: req.user.id,
          ownerId,
          path: req.path,
        });

        return res.status(403).json({
          status: 'error',
          error: { code: 403, message: 'Access denied' },
        });
      }

      next();
    } catch (err) {
      logger.error('Error checking ownership', { error: err.message });
      return res.status(500).json({
        status: 'error',
        error: { code: 500, message: 'Authorization check failed' },
      });
    }
  };
}

/**
 * Check if user is a member of the project
 *
 * @param {Function} getProjectId - Function to extract project ID from request
 * @returns {Function} Express middleware
 *
 * @example
 * router.get('/projects/:projectId/issues', requireProjectMember(req => req.params.projectId), getIssues);
 */
function requireProjectMember(getProjectId) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Authentication required' },
      });
    }

    // Admins can access any project
    if (req.user.role === ROLES.ADMIN) {
      return next();
    }

    try {
      const projectId = await getProjectId(req);

      if (!projectId) {
        return res.status(400).json({
          status: 'error',
          error: { code: 400, message: 'Project ID required' },
        });
      }

      // Check project membership (requires Project model with members association)
      const { Project } = require('../models');
      const project = await Project.findByPk(projectId, {
        include: [
          {
            association: 'members',
            where: { id: req.user.id },
            required: false,
          },
        ],
      });

      if (!project) {
        return res.status(404).json({
          status: 'error',
          error: { code: 404, message: 'Project not found' },
        });
      }

      // Check if user is lead or member
      const isLead = project.leadId === req.user.id;
      const isMember = project.members && project.members.length > 0;
      const isCreator = project.createdBy === req.user.id;

      if (!isLead && !isMember && !isCreator) {
        logger.warn('Access denied - not project member', {
          userId: req.user.id,
          projectId,
          path: req.path,
        });

        return res.status(403).json({
          status: 'error',
          error: { code: 403, message: 'Not a member of this project' },
        });
      }

      // Attach project to request for use in handler
      req.project = project;
      req.projectRole = isLead ? ROLES.PROJECT_LEAD : ROLES.MEMBER;

      next();
    } catch (err) {
      logger.error('Error checking project membership', { error: err.message });
      return res.status(500).json({
        status: 'error',
        error: { code: 500, message: 'Authorization check failed' },
      });
    }
  };
}

/**
 * Check if user is project lead or admin
 *
 * @param {Function} getProjectId - Function to extract project ID from request
 * @returns {Function} Express middleware
 */
function requireProjectLead(getProjectId) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Authentication required' },
      });
    }

    // Admins can do anything
    if (req.user.role === ROLES.ADMIN) {
      return next();
    }

    try {
      const projectId = await getProjectId(req);
      const { Project } = require('../models');
      const project = await Project.findByPk(projectId);

      if (!project) {
        return res.status(404).json({
          status: 'error',
          error: { code: 404, message: 'Project not found' },
        });
      }

      if (project.leadId !== req.user.id) {
        logger.warn('Access denied - not project lead', {
          userId: req.user.id,
          projectId,
          leadId: project.leadId,
        });

        return res.status(403).json({
          status: 'error',
          error: { code: 403, message: 'Project lead access required' },
        });
      }

      req.project = project;
      next();
    } catch (err) {
      logger.error('Error checking project lead', { error: err.message });
      return res.status(500).json({
        status: 'error',
        error: { code: 500, message: 'Authorization check failed' },
      });
    }
  };
}

module.exports = {
  ROLES,
  ROLE_LEVELS,
  requireRole,
  requireRoleLevel,
  requireOwnership,
  requireProjectMember,
  requireProjectLead,
};
