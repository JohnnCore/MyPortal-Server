const { logger } = require('../lib/logger');
const { projectService } = require('../services');
const { parsePaginationParams } = require('../lib/pagination');

exports.getProjects = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Use shared pagination helper to normalize limit/offset/page
    const { limit, offset, page, sortOrder, sortBy } = parsePaginationParams(req.query);

    // Build options expected by service
    const pageForService = page || Math.floor(offset / limit) + 1;
    const options = {
      page: pageForService,
      perPage: limit,
      q: req.query.q || req.query.search,
      sortBy: sortBy,
      order: sortOrder,
    };

    // Use service to get accessible projects with options
    const result = await projectService.getAccessibleProjects(userId, options);

    logger.info('Projects retrieved', {
      userId,
      count: result.pagination.total_count,
    });

    res.json({
      status: 'success',
      data: result.projects,
      pagination: result.pagination,
    });
  } catch (err) {
    logger.error('Failed to retrieve projects', {
      userId: req.user?.id,
      error: err.message,
    });
    next(err);
  }
};

exports.getProject = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id)
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing project ID' },
      });

    // Use service to get project
    const project = await projectService.getProjectById(id);
    if (!project)
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: 'Project not found' },
      });

    res.json({ status: 'success', data: project });
  } catch (err) {
    next(err);
  }
};

exports.createProject = async (req, res, next) => {
  try {
    const {
      name,
      key,
      issueTypes = [],
      stories = [],
      issueStatuses = [],
      priorities = [],
      projectMembers = [],
    } = req.body;

    const userId = req.user.id;

    // Delegate to service (service handles transactions internally)
    const result = await projectService.createProjectWithValidation(
      { name, key, issueTypes, stories, issueStatuses, priorities, projectMembers },
      userId
    );

    if (!result.success) {
      const statusCode = result.code || 400;
      return res.status(statusCode).json({
        status: 'error',
        error: { code: statusCode, message: result.error },
      });
    }

    logger.info('Project created', {
      projectId: result.data.id,
      projectName: name,
      createdBy: userId,
    });

    res.status(201).json({
      status: 'success',
      data: result.data,
      message: 'Project created successfully',
    });
  } catch (err) {
    logger.error('Failed to create project', {
      projectName: req.body.name,
      userId: req.user?.id,
      error: err.message,
    });
    next(err);
  }
};

exports.updateProject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, key } = req.body;

    // Use service to update project
    const project = await projectService.updateProject(id, { name, key });

    if (!project)
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: 'Project not found' },
      });

    res.json({
      status: 'success',
      data: project,
      message: 'Project updated successfully',
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Use service to delete project
    const deleted = await projectService.deleteProject(id);

    if (!deleted)
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: 'Project not found' },
      });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

exports.getProjectMembers = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!projectId)
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Missing projectId' },
      });

    // Use service to get project members
    const result = await projectService.getProjectMembers(projectId);

    if (!result)
      return res.status(404).json({
        status: 'error',
        error: { code: 404, message: 'Project not found' },
      });

    const members = [result.project.leadUser, ...result.members];

    res.json({ status: 'success', data: members });
  } catch (err) {
    next(err);
  }
};
