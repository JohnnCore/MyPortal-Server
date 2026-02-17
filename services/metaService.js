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
      order: [['order', 'ASC']],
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

  /**
   * Reorder a status within a project
   * @param {number} statusId - Status ID to reorder
   * @param {number} newIndex - New position index
   * @param {number} projectId - Project ID for validation
   */
  async reorderStatus(statusId, newIndex, projectId) {
    const { sequelize } = this.IssueStatus;
    const { Op } = require('sequelize');

    return sequelize.transaction(async (t) => {
      // Find the status and verify it belongs to the project
      const status = await this.IssueStatus.findOne({
        where: { id: statusId, projectId },
        transaction: t,
      });

      if (!status) {
        throw new Error('Status not found or does not belong to this project');
      }

      const oldOrder = status.order;

      // If the order hasn't changed, return early
      if (oldOrder === newIndex) {
        return status;
      }

      if (oldOrder < newIndex) {
        // Moving down: decrement order for statuses between old and new position
        await this.IssueStatus.update(
          { order: sequelize.literal('"order" - 1') },
          {
            where: {
              projectId,
              order: {
                [Op.gt]: oldOrder,
                [Op.lte]: newIndex,
              },
            },
            transaction: t,
          }
        );
      } else if (oldOrder > newIndex) {
        // Moving up: increment order for statuses between new and old position
        await this.IssueStatus.update(
          { order: sequelize.literal('"order" + 1') },
          {
            where: {
              projectId,
              order: {
                [Op.gte]: newIndex,
                [Op.lt]: oldOrder,
              },
            },
            transaction: t,
          }
        );
      }

      // Update the status's order
      status.order = newIndex;
      await status.save({ transaction: t });

      return status;
    });
  }
}

module.exports = MetaService;
