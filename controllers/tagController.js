const { tagService } = require('../services');
const { logger } = require('../lib/logger');

// Get all tags for a specific project
exports.getProjectTags = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const tags = await tagService.getProjectTags(projectId);
    res.json({
      status: 'success',
      data: tags,
      pagination: { total_count: tags.length },
    });
  } catch (err) {
    logger.error('Failed to get project tags', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

// Create or reuse a tag in the current project
exports.createProjectTag = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Tag name is required' },
      });
    }

    const tag = await tagService.findOrCreate({
      name,
      projectId,
      createdBy: req.user?.id,
    });

    logger.info('Project tag created/found', {
      projectId,
      tagId: tag.id,
      tagName: tag.name,
    });

    res.status(201).json({
      status: 'success',
      data: tag,
      message: 'Tag created',
    });
  } catch (err) {
    logger.error('Failed to create project tag', {
      projectId: req.params.projectId,
      error: err.message,
    });
    next(err);
  }
};

// Attach tags to an issue (all within the same project)
exports.attachTagsToIssue = async (req, res, next) => {
  try {
    const { issueId } = req.params;
    const { tags } = req.body;
    const userId = req.user?.id;

    if (!Array.isArray(tags)) {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'tags must be an array' },
      });
    }

    const result = await tagService.attachTagsToIssue(
      issueId,
      tags,
      req.body.projectId || req.params.projectId,
      userId
    );

    if (!result.success) {
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: result.error },
      });
    }

    logger.info('Tags attached to issue', {
      issueId,
      tagCount: tags.length,
    });

    res.json({
      status: 'success',
      data: result.issue,
      message: 'Tags attached to issue',
    });
  } catch (err) {
    logger.error('Failed to attach tags to issue', {
      issueId: req.params.issueId,
      error: err.message,
    });
    next(err);
  }
};
