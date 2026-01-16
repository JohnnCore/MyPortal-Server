/**
 * Issue Service Layer
 * Handles business logic for issue-related operations
 * Provides a clean separation between controllers and data access
 *
 * TRANSACTION PATTERN: Services own transaction management.
 * Controllers should NOT create transactions - they call service methods
 * which handle transactions internally when needed.
 */

const { Op } = require('sequelize');
const { withTransaction } = require('../lib/withTransaction');

class IssueService {
  constructor(models) {
    this.Issue = models.Issue;
    this.Project = models.Project;
    this.IssueType = models.IssueType;
    this.IssueStatus = models.IssueStatus;
    this.Priority = models.Priority;
    this.User = models.User;
    this.Tag = models.Tag;
    this.IssueComment = models.IssueComment;
    this.sequelize = models.sequelize;
    // TagService is assigned by the central service initializer in services/index.js
    // so that all tag-processing logic is centralized and code duplication is avoided.
    this.tagService = null;
  }

  /**
   * Get paginated issues for a project
   */
  async getIssuesByProject(projectId, { limit, offset }) {
    const totalCount = await this.Issue.count({ where: { projectId } });

    const issues = await this.Issue.findAll({
      where: { projectId },
      include: ['type', 'status', 'priority', 'tags'],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return { issues, totalCount };
  }

  /**
   * Get a single issue by ID with all relations
   */
  async getIssueById(id, projectId) {
    return this.Issue.findOne({
      where: { projectId, id },
      include: ['type', 'status', 'priority', 'tags', 'assigneeUser', 'creatorUser'],
    });
  }

  /**
   * Get issue by ID only (for updates)
   */
  async findById(id, transaction = null) {
    const options = transaction ? { transaction } : {};
    return this.Issue.findByPk(id, options);
  }

  /**
   * Validate project exists
   */
  async validateProject(projectId) {
    const project = await this.Project.findByPk(projectId);
    return project;
  }

  /**
   * Validate issue foreign keys (type, status, priority)
   */
  async validateIssueForeignKeys(projectId, { typeId, statusId, priorityId }, transaction = null) {
    const queryOptions = transaction ? { transaction } : {};
    const errors = [];

    if (typeId) {
      const type = await this.IssueType.findOne({
        where: { id: typeId, projectId },
        ...queryOptions,
      });
      if (!type)
        errors.push({
          field: 'typeId',
          message: 'Invalid or mismatched typeId',
        });
    }

    if (statusId) {
      const status = await this.IssueStatus.findOne({
        where: { id: statusId, projectId },
        ...queryOptions,
      });
      if (!status)
        errors.push({
          field: 'statusId',
          message: 'Invalid or mismatched statusId',
        });
    }

    if (priorityId) {
      const priority = await this.Priority.findOne({
        where: { id: priorityId, projectId },
        ...queryOptions,
      });
      if (!priority)
        errors.push({
          field: 'priorityId',
          message: 'Invalid or mismatched priorityId',
        });
    }

    return errors;
  }

  /**
   * Validate assignee user exists
   */
  async validateAssignee(assigneeId, options = {}) {
    if (!assigneeId) return null;
    const user = await this.User.findByPk(assigneeId, options);
    return user ? null : { field: 'assignee', message: 'Invalid assignee user ID' };
  }

  /**
   * Full issue creation with all validations (transactional)
   * This is the main method controllers should call for creating issues.
   * Handles: project validation, FK validation, assignee validation, key generation, tag processing
   *
   * @param {Object} params - Creation parameters
   * @param {number} params.projectId - Project ID
   * @param {string} params.title - Issue title
   * @param {string} params.description - Issue description
   * @param {Array} params.tags - Tag names/objects
   * @param {number} params.assigneeId - Assignee user ID
   * @param {number} params.typeId - Issue type ID
   * @param {number} params.statusId - Issue status ID
   * @param {number} params.priorityId - Priority ID
   * @param {number} params.createdBy - User ID who created
   * @param {Function} generateKeyFn - Function to generate unique key
   * @returns {Promise<{success: boolean, issue?: Object, error?: string}>}
   */
  async createIssueWithValidation(params, generateKeyFn) {
    const {
      projectId,
      title,
      description,
      tags = [],
      assigneeId,
      typeId,
      statusId,
      priorityId,
      createdBy,
    } = params;

    return withTransaction(async (t) => {
      // Validate project exists
      const project = await this.Project.findByPk(projectId, { transaction: t });
      if (!project) {
        return { success: false, error: 'Invalid projectId' };
      }

      // Validate foreign keys
      const fkErrors = await this.validateIssueForeignKeys(
        projectId,
        { typeId, statusId, priorityId },
        { transaction: t }
      );
      if (fkErrors.length > 0) {
        return { success: false, error: fkErrors[0].message };
      }

      // Validate assignee
      if (assigneeId) {
        const assigneeError = await this.validateAssignee(assigneeId, { transaction: t });
        if (assigneeError) {
          return { success: false, error: assigneeError.message };
        }
      }

      // Generate unique key
      const key = await generateKeyFn(project, this.Issue, t);

      // Process tags
      let tagInstances = [];
      if (tags.length > 0 && this.tagService) {
        tagInstances = await this.tagService.processTagsForIssue(tags, projectId, createdBy, t);
      }

      // Create the issue
      const issue = await this.Issue.create(
        {
          projectId,
          key,
          title,
          description,
          assigneeId: assigneeId || null,
          typeId,
          statusId,
          priorityId: priorityId || 1,
          createdBy,
        },
        { transaction: t }
      );

      // Associate tags
      if (tagInstances.length > 0) {
        await issue.setTags(tagInstances, { transaction: t });
      }

      // Return full issue with relations
      const fullIssue = await this.Issue.findByPk(issue.id, {
        include: ['type', 'status', 'priority', 'tags', 'assigneeUser', 'creatorUser'],
        transaction: t,
      });

      return { success: true, issue: fullIssue };
    });
  }

  /**
   * Full issue update with all validations (transactional)
   *
   * @param {number} issueId - Issue ID to update
   * @param {Object} updates - Fields to update
   * @param {number} userId - User making the update
   * @returns {Promise<{success: boolean, issue?: Object, error?: string}>}
   */
  async updateIssueWithValidation(issueId, updates, userId) {
    const { title, description, assigneeId, typeId, statusId, priorityId, tags = [] } = updates;

    return withTransaction(async (t) => {
      // Find the issue
      const issue = await this.Issue.findByPk(issueId, { transaction: t });
      if (!issue) {
        return { success: false, error: 'Issue not found', code: 404 };
      }

      const projectId = issue.projectId;

      // Validate foreign keys
      const fkErrors = await this.validateIssueForeignKeys(
        projectId,
        { typeId, statusId, priorityId },
        { transaction: t }
      );
      if (fkErrors.length > 0) {
        return { success: false, error: fkErrors[0].message, code: 400 };
      }

      // Update issue fields
      issue.title = title ?? issue.title;
      issue.description = description ?? issue.description;
      issue.assigneeId = assigneeId ?? issue.assigneeId;
      if (typeId) issue.typeId = typeId;
      if (priorityId) issue.priorityId = priorityId;

      // Handle status change with reordering
      if (statusId && statusId !== issue.statusId) {
        issue.statusId = statusId;
        const countInNewColumn = await this.Issue.count({
          where: { statusId },
          transaction: t,
        });
        issue.order = countInNewColumn;
      }

      await issue.save({ transaction: t });

      // Process and update tags
      if (this.tagService) {
        const tagInstances = await this.tagService.processTagsForIssue(tags, projectId, userId, t);
        await issue.setTags(tagInstances, { transaction: t });
      }

      // Return updated issue with relations
      const updatedIssue = await this.Issue.findByPk(issueId, {
        include: ['type', 'status', 'priority', 'tags', 'assigneeUser', 'creatorUser'],
        transaction: t,
      });

      return { success: true, issue: updatedIssue };
    });
  }

  /**
   * Create a new issue with tags (transactional)
   * @param {Object} data - Issue data
   * @param {Array} tagInstances - Tag instances to associate
   * @param {Object} options - Optional { transaction } for nested calls
   */
  async createIssue(data, tagInstances = [], options = {}) {
    return withTransaction(async (t) => {
      const issue = await this.Issue.create(data, { transaction: t });

      if (tagInstances.length > 0) {
        await issue.setTags(tagInstances, { transaction: t });
      }

      return this.Issue.findByPk(issue.id, {
        include: ['type', 'status', 'priority', 'tags', 'assigneeUser', 'creatorUser'],
        transaction: t,
      });
    }, options);
  }

  /**
   * Update an issue (transactional)
   * @param {Object} issue - Issue instance or issue ID
   * @param {Object} updates - Fields to update
   * @param {Object} options - Optional { transaction } for nested calls
   */
  async updateIssue(issue, updates, options = {}) {
    return withTransaction(async (t) => {
      // If issue is an ID, fetch it
      const issueInstance =
        typeof issue === 'object' ? issue : await this.Issue.findByPk(issue, { transaction: t });

      if (!issueInstance) {
        throw new Error('Issue not found');
      }

      issueInstance.title = updates.title ?? issueInstance.title;
      issueInstance.description = updates.description ?? issueInstance.description;
      issueInstance.assigneeId = updates.assigneeId ?? issueInstance.assigneeId;
      if (updates.typeId) issueInstance.typeId = updates.typeId;
      if (updates.priorityId) issueInstance.priorityId = updates.priorityId;

      // Handle status change with reordering
      if (updates.statusId && updates.statusId !== issueInstance.statusId) {
        issueInstance.statusId = updates.statusId;

        // Get count in new column to place at bottom
        const countInNewColumn = await this.Issue.count({
          where: { statusId: updates.statusId },
          transaction: t,
        });
        issueInstance.order = countInNewColumn;
      }

      await issueInstance.save({ transaction: t });
      return issueInstance;
    }, options);
  }

  /**
   * Get issue with full relations
   */
  async getIssueWithRelations(id) {
    return this.Issue.findByPk(id, {
      include: ['type', 'status', 'priority', 'tags', 'assigneeUser', 'creatorUser'],
    });
  }

  /**
   * Move issue to a different status column or reorder within same column (transactional)
   * Uses batch updates for performance
   * @param {number} issueId - Issue ID to move
   * @param {number} statusId - Target status ID
   * @param {number} newIndex - New position index
   * @param {Object} options - Optional { transaction } for nested calls
   */
  async moveIssue(issueId, statusId, newIndex, options = {}) {
    return withTransaction(async (t) => {
      const issue = await this.Issue.findByPk(issueId, { transaction: t });
      if (!issue) return { error: 'Issue not found' };

      const oldStatusId = issue.statusId;
      const oldOrder = issue.order;

      // Moving to a different column
      if (oldStatusId !== statusId) {
        // Batch update OLD column - decrement order for all issues after the moved one
        await this.Issue.update(
          { order: this.sequelize.literal('"order" - 1') },
          {
            where: {
              statusId: oldStatusId,
              order: { [Op.gt]: oldOrder },
            },
            transaction: t,
          }
        );

        // Batch update NEW column - increment order for all issues at or after newIndex
        await this.Issue.update(
          { order: this.sequelize.literal('"order" + 1') },
          {
            where: {
              statusId,
              order: { [Op.gte]: newIndex },
            },
            transaction: t,
          }
        );

        // Update the moved issue
        issue.statusId = statusId;
        issue.order = newIndex;
        await issue.save({ transaction: t });
      }
      // Reordering within the same column
      else {
        if (oldOrder < newIndex) {
          // Moving down: decrement order for issues between old and new position
          await this.Issue.update(
            { order: this.sequelize.literal('"order" - 1') },
            {
              where: {
                statusId,
                order: {
                  [Op.gt]: oldOrder,
                  [Op.lte]: newIndex,
                },
              },
              transaction: t,
            }
          );
        } else if (oldOrder > newIndex) {
          // Moving up: increment order for issues between new and old position
          await this.Issue.update(
            { order: this.sequelize.literal('"order" + 1') },
            {
              where: {
                statusId,
                order: {
                  [Op.gte]: newIndex,
                  [Op.lt]: oldOrder,
                },
              },
              transaction: t,
            }
          );
        }

        // Update the moved issue's order
        issue.order = newIndex;
        await issue.save({ transaction: t });
      }

      return { issue, oldStatusId, oldOrder };
    }, options);
  }

  /**
   * Get updated issues for a status column (for returning after move)
   */
  async getIssuesByStatus(statusId) {
    return this.Issue.findAll({
      where: { statusId },
      order: [['order', 'ASC']],
    });
  }

  /**
   * Create a comment on an issue
   */
  async createComment({ issueId, userId, content }) {
    // Validate issue exists
    const issue = await this.Issue.findByPk(issueId);
    if (!issue) return { error: 'Issue not found' };

    // Validate user exists
    const user = await this.User.findByPk(userId);
    if (!user) return { error: 'User not found' };

    // Create comment
    const comment = await this.IssueComment.create({
      issueId,
      userId,
      content,
      createdBy: userId,
    });

    // Return with user info
    return this.IssueComment.findByPk(comment.id, {
      include: [{ model: this.User, as: 'user', attributes: ['id', 'username'] }],
    });
  }

  /**
   * Get all comments for an issue
   */
  async getComments(issueId) {
    const comments = await this.IssueComment.findAll({
      where: { issueId },
      include: [
        {
          model: this.User,
          as: 'user',
          attributes: ['id', 'username'],
        },
      ],
      order: [['createdAt', 'ASC']],
    });

    return comments;
  }
}

module.exports = IssueService;
