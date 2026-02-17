const { logger } = require('../lib/logger');
const { parsePaginationParams, buildPaginationMeta } = require('../lib/pagination');
const { issueService } = require('../services');
const { generateUniqueIssueKey } = require('../lib/keyGenerator');

exports.getIssues = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!projectId)
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId parameter' },
      });

    // Parse pagination params (supports cursor or offset)
    const { limit, offset, cursor } = parsePaginationParams(req.query);

    // Helper to parse single or multiple IDs
    const parseIds = (value) => {
      if (Array.isArray(value)) {
        return value.map((v) => parseInt(v, 10));
      }
      if (typeof value === 'string' && value.includes(',')) {
        return value.split(',').map((v) => parseInt(v.trim(), 10));
      }
      return [parseInt(value, 10)];
    };

    // Parse filter params
    const filters = {};
    if (req.query.statusIds) filters.statusId = parseIds(req.query.statusIds);
    if (req.query.typeIds) filters.typeId = parseIds(req.query.typeIds);
    if (req.query.priorityIds) filters.priorityId = parseIds(req.query.priorityIds);
    if (req.query.assigneeIds) filters.assigneeId = parseIds(req.query.assigneeIds);
    if (req.query.tags) {
      // Parse comma-separated tags (can be IDs or names)
      const tagValue = Array.isArray(req.query.tags) ? req.query.tags : [req.query.tags];
      filters.tags = tagValue.flatMap((t) =>
        t
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
      );
    }
    if (req.query.search) filters.search = req.query.search.trim();

    // Use service to get issues
    const result = await issueService.getIssuesByProject(projectId, {
      limit,
      offset,
      filters,
      cursor,
    });

    // result may contain { issues, totalCount } (offset) or { issues, nextCursor, hasMore } (cursor)
    const issues = result.issues;
    const totalCount = Object.prototype.hasOwnProperty.call(result, 'totalCount')
      ? result.totalCount
      : null;
    const nextCursor = result.nextCursor || null;
    const hasMore = typeof result.hasMore === 'boolean' ? result.hasMore : null;

    logger.info('Issues retrieved', {
      projectId,
      count: issues.length,
      totalCount,
      limit,
      offset,
      cursor: cursor || null,
      filters,
    });

    if (cursor) {
      // Keyset response shape
      return res.json({
        status: 'success',
        data: issues,
        pagination: { nextCursor, hasMore },
        filters,
      });
    }

    // Offset response (backwards compatible)
    res.json({
      status: 'success',
      data: issues,
      pagination: buildPaginationMeta(totalCount, limit, offset),
      filters,
    });
  } catch (err) {
    logger.error('Failed to retrieve issues', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

exports.getIssue = async (req, res, next) => {
  try {
    const { id, projectId } = req.params;
    if (!projectId)
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId parameter' },
      });

    const issue = await issueService.getIssueById(id, projectId);

    if (!issue)
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: 'Issue not found' },
      });

    res.json({ status: 'success', data: issue });
  } catch (err) {
    next(err);
  }
};

exports.createIssue = async (req, res, next) => {
  try {
    const {
      projectId,
      title,
      description,
      tags = [],
      assignee,
      typeId,
      statusId,
      priorityId,
    } = req.body;

    // Basic validation

    if (!projectId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });
    }

    logger.info('Creating issue', { projectId });

    // Delegate to service (service handles transactions internally)
    const result = await issueService.createIssueWithValidation(
      {
        projectId,
        title,
        description,
        tags,
        assigneeId: assignee || null,
        typeId,
        statusId,
        priorityId: priorityId || 1,
        createdBy: req.user?.id || null,
      },
      generateUniqueIssueKey
    );

    if (!result.success) {
      const statusCode = result.code || 400;
      return res.status(statusCode).json({
        status: 'error',
        error: { code: statusCode, message: result.error },
      });
    }

    res.status(201).json({
      status: 'success',
      data: result.issue,
      message: 'Issue created successfully',
    });
  } catch (err) {
    logger.error('Failed to create issue', {
      projectId: req.body.projectId,
      error: err.message,
    });
    next(err);
  }
};

exports.updateIssue = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, typeId, statusId, priorityId, assigneeId, tags = [] } = req.body;

    // Delegate to service (service handles transactions internally)
    const result = await issueService.updateIssueWithValidation(
      id,
      {
        title,
        description,
        assigneeId,
        typeId,
        statusId,
        priorityId,
        tags,
      },
      req.user
    );

    if (!result.success) {
      const statusCode = result.code || 400;
      return res.status(statusCode).json({
        status: 'error',
        error: { code: statusCode, message: result.error },
      });
    }

    res.json({
      status: 'success',
      data: result.data,
      message: 'Issue updated successfully',
    });
  } catch (err) {
    logger.error('Failed to update issue', {
      issueId: req.params.id,
      error: err.message,
    });
    next(err);
  }
};

exports.moveIssue = async (req, res, next) => {
  try {
    const { issueId, statusId, newIndex } = req.body;

    // Validation
    if (!issueId || statusId === undefined || newIndex === undefined) {
      return res.status(400).json({
        status: 'error',
        error: {
          code: 400,
          message: 'issueId, statusId and newIndex are required',
        },
      });
    }

    logger.info('Moving issue', {
      issueId,
      toStatus: statusId,
      toIndex: newIndex,
    });

    // Use service to move issue (service handles transactions internally)
    const result = await issueService.moveIssue(issueId, statusId, newIndex);

    if (result.error) {
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: result.error },
      });
    }

    logger.info('Issue moved successfully', {
      issueId,
      fromStatus: result.oldStatusId,
      toStatus: statusId,
      newOrder: newIndex,
    });

    // Fetch updated issues for this status using service
    const updatedIssues = await issueService.getIssuesByStatus(statusId);

    res.json({
      status: 'success',
      data: { issue: result.issue, updatedIssues },
      message: 'Issue moved and reordered successfully',
    });
  } catch (err) {
    logger.error('Failed to move issue', {
      issueId: req.body.issueId,
      error: err.message,
    });
    next(err);
  }
};

// Create a comment for an issue
exports.createComment = async (req, res, next) => {
  try {
    const { issueId, content } = req.body;
    const userId = req.user.id;

    if (!issueId || !userId || !content) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing required fields' },
      });
    }

    // Use service to create comment
    const comment = await issueService.createComment({
      issueId,
      userId,
      content,
    });
  } catch (err) {
    logger.error('Failed to update issue', {
      issueId: req.params.id,
      error: err.message,
    });
    next(err);
  }
};

exports.moveIssue = async (req, res, next) => {
  try {
    const { issueId, statusId, newIndex } = req.body;

    // Validation
    if (!issueId || statusId === undefined || newIndex === undefined) {
      return res.status(400).json({
        status: 'error',
        error: {
          code: 400,
          message: 'issueId, statusId and newIndex are required',
        },
      });
    }

    logger.info('Moving issue', {
      issueId,
      toStatus: statusId,
      toIndex: newIndex,
    });

    // Use service to move issue (service handles transactions internally)
    const result = await issueService.moveIssue(issueId, statusId, newIndex);

    if (comment.error) {
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: comment.error },
      });
    }

    res.status(201).json({
      status: 'success',
      data: comment,
      message: 'Comment created',
    });
  } catch (err) {
    next(err);
  }
};

// List all comments for an issue
exports.getComments = async (req, res, next) => {
  try {
    const { issueId } = req.params;

    if (!issueId) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing issueId parameter' },
      });
    }

    // Use service to get comments
    const comments = await issueService.getComments(issueId);

    res.json({
      status: 'success',
      data: comments,
      pagination: { total_count: comments.length },
    });
  } catch (err) {
    next(err);
  }
};
