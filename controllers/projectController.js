const { logger } = require('../lib/logger');
const { projectService } = require('../services');

exports.getProjects = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Use service to get accessible projects
    const accessibleProjects = await projectService.getAccessibleProjects(userId);

    logger.info('Projects retrieved', {
      userId,
      count: accessibleProjects.length,
    });

    res.json({
      status: 'success',
      data: accessibleProjects,
      pagination: { total_count: accessibleProjects.length },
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
      issueStatuses = [],
      priorities = [],
      projectMembers = [],
    } = req.body;

    const userId = req.user.id;

    // Delegate to service (service handles transactions internally)
    const result = await projectService.createProjectWithValidation(
      { name, key, issueTypes, issueStatuses, priorities, projectMembers },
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

    res.json({ status: 'success', data: result.members });
  } catch (err) {
    next(err);
  }
};
