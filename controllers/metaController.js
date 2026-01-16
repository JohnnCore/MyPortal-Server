const { metaService } = require('../services');
const { logger } = require('../lib/logger');
const cache = require('../lib/cache');
const { META_TTL } = require('../config/constants');

// TTL for meta/reference data (24 hours). We invalidate on writes, TTL is safety net.
/**
 * Time-to-live (TTL) for meta cache, in seconds.
 * Reads the value from the environment variable META_CACHE_TTL_SECONDS and parses it as a base-10 integer.
 * If the variable is unset or not a valid number, falls back to 86400 (24 hours).
 * @type {number}
 */

exports.getIssueTypes = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }

    const key = `meta:types:project:${projectId}`;
    const types = await cache.getOrSet(key, META_TTL, () => metaService.getIssueTypes(projectId));
    res.json({
      status: 'success',
      data: types,
      pagination: { total_count: types.length },
    });
  } catch (err) {
    logger.error('Failed to get issue types', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

exports.getIssueStatuses = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }

    const key = `meta:statuses:project:${projectId}`;

    const statuses = await cache.getOrSet(key, META_TTL, () =>
      metaService.getIssueStatuses(projectId)
    );
    res.json({
      status: 'success',
      data: statuses,
      pagination: { total_count: statuses.length },
    });
  } catch (err) {
    logger.error('Failed to get issue statuses', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

exports.createIssueStatus = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const { name } = req.body;

    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }
    if (!name || typeof name !== 'string') {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing or invalid status name' },
      });
    }

    const newStatus = await metaService.createStatus({
      name,
      projectId,
      createdBy: req.user?.id,
    });

    logger.info('Issue status created', {
      projectId,
      statusId: newStatus.id,
      statusName: name,
    });

    // invalidate statuses cache for this project
    try {
      await cache.del(`meta:statuses:project:${projectId}`);
    } catch (err) {
      logger.warn('Failed to invalidate statuses cache', {
        projectId,
        error: err.message,
      });
    }

    res.status(201).json({
      status: 'success',
      data: newStatus,
      message: 'Status created',
    });
  } catch (err) {
    logger.error('Failed to create issue status', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

exports.renameIssueStatuses = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }

    const { statusId, status } = req.body;
    if (!status || typeof status !== 'string') {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing or invalid status name' },
      });
    }

    const { status: issueStatus, created } = await metaService.renameOrCreateStatus({
      statusId,
      name: status,
      projectId,
      createdBy: req.user?.id,
    });

    // invalidate statuses cache for this project on rename/create
    try {
      await cache.del(`meta:statuses:project:${projectId}`);
    } catch (err) {
      logger.warn('Failed to invalidate statuses cache', {
        projectId,
        error: err.message,
      });
    }

    if (created) {
      logger.info('Issue status created during rename', {
        projectId,
        statusId: issueStatus.id,
      });
      return res.status(201).json({
        status: 'success',
        data: issueStatus,
        message: 'Status created successfully',
      });
    }

    logger.info('Issue status renamed', {
      projectId,
      statusId: issueStatus.id,
      newName: status,
    });

    return res.status(200).json({
      status: 'success',
      data: issueStatus,
      message: 'Status renamed successfully',
    });
  } catch (err) {
    logger.error('Error renaming status', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

exports.getIssuePriorities = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }

    const key = `meta:priorities:project:${projectId}`;
    const priorities = await cache.getOrSet(key, META_TTL, () =>
      metaService.getPriorities(projectId)
    );
    res.json({
      status: 'success',
      data: priorities,
      pagination: { total_count: priorities.length },
    });
  } catch (err) {
    logger.error('Failed to get issue priorities', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};
