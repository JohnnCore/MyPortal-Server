/**
 * Meta Service Layer
 * Handles issue types, statuses, and priorities business logic
 */

class MetaService {
  constructor(models) {
    this.IssueType = models.IssueType;
    this.IssueStatus = models.IssueStatus;
    this.Priority = models.Priority;
    this.Project = models.Project;
  }

  /**
   * Get all issue types for a project
   */
  async getIssueTypes(projectId) {
    return this.IssueType.findAll({
      where: { projectId },
      order: [['id', 'ASC']],
    });
  }

  /**
   * Get all issue statuses for a project
   */
  async getIssueStatuses(projectId) {
    return this.IssueStatus.findAll({
      where: { projectId },
      order: [['id', 'ASC']],
    });
  }

  /**
   * Get all priorities for a project
   */
  async getPriorities(projectId) {
    return this.Priority.findAll({
      where: { projectId },
      order: [['id', 'ASC']],
    });
  }

  /**
   * Create a new issue status
   */
  async createStatus({ name, projectId, createdBy }) {
    return this.IssueStatus.create({ name, projectId, createdBy });
  }

  /**
   * Find status by ID and project
   */
  async findStatusById(statusId, projectId) {
    return this.IssueStatus.findOne({
      where: { id: statusId, projectId },
    });
  }

  /**
   * Rename or create a status
   */
  async renameOrCreateStatus({ statusId, name, projectId, createdBy }) {
    let status = null;

    if (statusId) {
      status = await this.findStatusById(statusId, projectId);
    }

    if (!status) {
      // Create new status
      return {
        status: await this.createStatus({ name, projectId, createdBy }),
        created: true,
      };
    }

    // Rename existing status
    status.name = name;
    await status.save();
    return { status, created: false };
  }

  /**
   * Create a new issue type
   */
  async createType({ name, projectId, createdBy }) {
    return this.IssueType.create({ name, projectId, createdBy });
  }

  /**
   * Create a new priority
   */
  async createPriority({ name, projectId, createdBy }) {
    return this.Priority.create({ name, projectId, createdBy });
  }
}

module.exports = MetaService;
