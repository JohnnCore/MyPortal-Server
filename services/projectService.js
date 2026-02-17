/**
 * Project Service Layer
 * Handles business logic for project-related operations
 */

const { Op } = require('sequelize');
const { withTransaction } = require('../lib/withTransaction');

class ProjectService {
  constructor(models) {
    this.Project = models.Project;
    this.IssueType = models.IssueType;
    this.IssueStatus = models.IssueStatus;
    this.Priority = models.Priority;
    this.User = models.User;
    this.sequelize = models.sequelize;
  }

  /**
   * Get all projects accessible by a user
   * User must be lead, creator, or member
   */
  async getAccessibleProjects(userId, options = {}) {
    // options: { page, perPage, q, sortBy, order }
    const page = Math.max(1, parseInt(options.page, 10) || 1);
    const perPage = Math.min(
      100,
      Math.max(1, parseInt(options.perPage || options.per_page, 10) || 20)
    );
    const offset = (page - 1) * perPage;
    const q = options.q ? String(options.q).trim() : null;

    const sortByRaw = options.sortBy || options.sort_by || 'id';
    const allowedSort = ['id', 'name', 'key', 'createdAt', 'updatedAt'];
    const sortBy = allowedSort.includes(sortByRaw) ? sortByRaw : 'id';
    const order = String(options.order || 'asc').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    // Build search filter for name
    const nameFilter = q ? { name: { [Op.iLike || Op.like]: `%${q}%` } } : null;

    // Query owned projects (lead or createdBy)
    const ownedWhere = {
      [Op.or]: [{ leadId: userId }, { createdBy: userId }],
    };
    if (nameFilter) {
      ownedWhere[Op.and] = ownedWhere[Op.and] || [];
      ownedWhere[Op.and].push(nameFilter);
    }

    const include = [
      {
        model: this.User,
        as: 'members',
        attributes: ['id', 'username', 'email'],
        through: { attributes: [] },
        required: false,
      },
      {
        model: this.User,
        as: 'leadUser',
        attributes: ['id', 'username', 'email'],
        required: false,
      },
    ];

    const ownedProjects = await this.Project.findAll({
      where: ownedWhere,
      include,
    });

    // Query projects where user is a member
    const memberInclude = [
      {
        model: this.User,
        as: 'members',
        where: { id: userId },
        attributes: ['id', 'username', 'email'],
        through: { attributes: [] },
        required: true,
      },
      {
        model: this.User,
        as: 'leadUser',
        attributes: ['id', 'username', 'email'],
        required: false,
      },
    ];

    const memberWhere = {};
    if (nameFilter) {
      memberWhere[Op.and] = [nameFilter];
    }

    const memberProjects = await this.Project.findAll({
      where: memberWhere,
      include: memberInclude,
    });

    // Merge and deduplicate projects by id
    const projectMap = new Map();
    [...ownedProjects, ...memberProjects].forEach((p) => {
      if (!projectMap.has(p.id)) projectMap.set(p.id, p);
    });

    const merged = Array.from(projectMap.values());

    // Sort merged list
    merged.sort((a, b) => {
      let va = a[sortBy];
      let vb = b[sortBy];
      if (sortBy === 'name') {
        va = (va || '').toString().toLowerCase();
        vb = (vb || '').toString().toLowerCase();
        return order === 'ASC' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      // numeric/date fallback
      if (va == null) return 1;
      if (vb == null) return -1;
      if (va < vb) return order === 'ASC' ? -1 : 1;
      if (va > vb) return order === 'ASC' ? 1 : -1;
      return 0;
    });

    const total = merged.length;
    const pageRows = merged.slice(offset, offset + perPage);
    const totalPages = Math.ceil(total / perPage) || 1;

    return {
      projects: pageRows,
      pagination: {
        total_count: total,
        page,
        per_page: perPage,
        total_pages: totalPages,
      },
    };
  }

  /**
   * Get a single project by ID
   */
  async getProjectById(id) {
    return this.Project.findByPk(id, { include: ['leadUser'] });
  }

  /**
   * Check if project name already exists
   */
  async projectNameExists(name, transaction = null) {
    const existing = await this.Project.findOne({
      where: { name },
      ...(transaction ? { transaction } : {}),
    });
    return !!existing;
  }

  /**
   * Create a new project with associated types, statuses, and priorities
   * Expects transaction to be passed from caller (for backward compatibility)
   */
  async createProject(data, userId, transaction) {
    const { name, key, issueTypes, issueStatuses, priorities, projectMembers } = data;

    const project = await this.Project.create(
      {
        name,
        key,
        leadId: userId,
        createdBy: userId,
        projectMembers,
      },
      { transaction }
    );

    // Create associated entities with createdBy
    if (Array.isArray(issueTypes) && issueTypes.length > 0) {
      const typesData = issueTypes.map((t) => ({
        name: t.name || t,
        projectId: project.id,
        createdBy: userId,
      }));
      await this.IssueType.bulkCreate(typesData, { transaction });
    }

    if (Array.isArray(issueStatuses) && issueStatuses.length > 0) {
      const statusesData = issueStatuses.map((s) => ({
        name: s.name || s,
        projectId: project.id,
        createdBy: userId,
      }));
      await this.IssueStatus.bulkCreate(statusesData, { transaction });
    }

    if (Array.isArray(priorities) && priorities.length > 0) {
      const prioritiesData = priorities.map((p) => ({
        name: p.name || p,
        projectId: project.id,
        createdBy: userId,
      }));
      await this.Priority.bulkCreate(prioritiesData, { transaction });
    }

    return project;
  }

  /**
   * Create a new project with full validation - handles transactions internally
   * This is the preferred method for controllers to use
   */
  async createProjectWithValidation(data, userId) {
    const {
      name,
      key,
      issueTypes = [],
      stories = [],
      issueStatuses = [],
      priorities = [],
      projectMembers = [],
    } = data;

    return withTransaction(async (t) => {
      // Check if project name already exists
      const existingName = await this.Project.findOne({
        where: { name },
        transaction: t,
      });
      if (existingName) {
        return { success: false, error: 'Project name already exists', code: 400 };
      }

      // Check if project key already exists
      if (key) {
        const existingKey = await this.Project.findOne({
          where: { key },
          transaction: t,
        });
        if (existingKey) {
          return { success: false, error: 'Project key already exists', code: 400 };
        }
      }

      // Create the project
      const project = await this.Project.create(
        {
          name,
          key,
          leadId: userId,
          createdBy: userId,
          projectMembers,
        },
        { transaction: t }
      );

      // Create associated entities
      if (issueTypes.length > 0) {
        const typesData = issueTypes.map((type) => ({
          name: type.name || type,
          projectId: project.id,
          createdBy: userId,
        }));
        await this.IssueType.bulkCreate(typesData, { transaction: t });
      }

      if (issueStatuses.length > 0) {
        const statusesData = issueStatuses.map((status) => ({
          name: status.name || status,
          projectId: project.id,
          createdBy: userId,
        }));
        await this.IssueStatus.bulkCreate(statusesData, { transaction: t });
      }

      if (stories.length > 0) {
        const storiesData = stories.map((story) => ({
          name: story.name || story,
          projectId: project.id,
          createdBy: userId,
        }));
        await this.Story.bulkCreate(storiesData, { transaction: t });
      }

      if (priorities.length > 0) {
        const prioritiesData = priorities.map((priority) => ({
          name: priority.name || priority,
          projectId: project.id,
          createdBy: userId,
        }));
        await this.Priority.bulkCreate(prioritiesData, { transaction: t });
      }

      // Get full project with config
      const fullProject = await this.Project.findByPk(project.id, {
        include: ['issueTypes', 'issueStatuses', 'priorities'],
        transaction: t,
      });

      return { success: true, data: fullProject };
    });
  }

  /**
   * Get a project with all its configuration
   */
  async getProjectWithConfig(projectId) {
    return this.Project.findByPk(projectId, {
      include: ['issueTypes', 'issueStatuses', 'priorities'],
    });
  }

  /**
   * Get project members
   */
  async getProjectMembers(projectId) {
    const project = await this.Project.findByPk(projectId, {
      include: [
        {
          model: this.User,
          as: 'members',
          attributes: ['id', 'username', 'email'],
        },
        {
          model: this.User,
          as: 'leadUser',
          attributes: ['id', 'username', 'email'],
        },
      ],
    });
    return project ? { project, members: project.members || [] } : null;
  }

  /**
   * Update a project
   */
  async updateProject(id, updates) {
    const project = await this.Project.findByPk(id);
    if (!project) return null;

    project.name = updates.name ?? project.name;
    project.key = updates.key ?? project.key;
    await project.save();

    return project;
  }

  /**
   * Delete a project
   */
  async deleteProject(id) {
    const project = await this.Project.findByPk(id);
    if (!project) return null;

    await project.destroy();
    return true;
  }

  /**
   * Start a transaction
   */
  async startTransaction() {
    return this.sequelize.transaction();
  }
}

module.exports = ProjectService;
