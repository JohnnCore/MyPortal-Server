const { metaService } = require('../services');
const { logger } = require('../lib/logger');
const cache = require('../lib/cache');
const { REDIS } = require('../config/constants');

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
    const types = await cache.getOrSet(key, REDIS.META_TTL_SECONDS, () =>
      metaService.getIssueTypes(projectId)
    );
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

    const statuses = await cache.getOrSet(key, REDIS.META_TTL_SECONDS, () =>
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
    const priorities = await cache.getOrSet(key, REDIS.META_TTL_SECONDS, () =>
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

exports.reorderStatus = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const { statusId, newIndex } = req.body;

    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }

    if (!statusId || newIndex === undefined || newIndex === null) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing statusId or newIndex' },
      });
    }

    if (typeof newIndex !== 'number' || newIndex < 0) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'newIndex must be a non-negative number' },
      });
    }

    const status = await metaService.reorderStatus(statusId, newIndex, projectId);

    logger.info('Status reordered successfully', {
      projectId,
      statusId,
      newIndex,
    });

    // Invalidate statuses cache for this project
    try {
      await cache.del(`meta:statuses:project:${projectId}`);
    } catch (err) {
      logger.warn('Failed to invalidate statuses cache', {
        projectId,
        error: err.message,
      });
    }

    // Fetch updated statuses for this project
    const updatedStatuses = await metaService.getIssueStatuses(projectId);

    res.json({
      status: 'success',
      data: { status, updatedStatuses },
      message: 'Status reordered successfully',
    });
  } catch (err) {
    logger.error('Failed to reorder status', {
      projectId: req.params.projectId,
      statusId: req.body.statusId,
      error: err.message,
    });
    next(err);
  }
};
