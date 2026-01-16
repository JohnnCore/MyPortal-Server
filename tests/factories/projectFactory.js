/**
 * Project Factory
 * Creates test project data and instances
 */

/**
 * Generate random project key
 * @returns {string} Project key (uppercase letters)
 */
function generateProjectKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let key = '';
  for (let i = 0; i < 4; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return key + Date.now().toString().slice(-4);
}

/**
 * Generate random test project data
 * @param {Object} overrides - Override default values
 * @returns {Object} Project data
 */
function buildProjectData(overrides = {}) {
  const timestamp = Date.now();

  return {
    name: `Test Project ${timestamp}`,
    key: generateProjectKey(),
    description: 'A test project for automated testing',
    ...overrides,
  };
}

/**
 * Create a project in the database
 * @param {Object} models - Sequelize models
 * @param {Object} owner - User who owns the project
 * @param {Object} overrides - Override default values
 * @returns {Promise<Object>} Created project
 */
async function createProject(models, owner, overrides = {}) {
  const projectData = buildProjectData(overrides);

  const project = await models.Project.create({
    ...projectData,
    leadId: owner.id,
    createdBy: owner.id,
  });

  // Add owner as a member
  await project.addMember(owner);

  return project;
}

/**
 * Create a project with default issue types, statuses, and priorities
 * @param {Object} models - Sequelize models
 * @param {Object} owner - User who owns the project
 * @param {Object} overrides - Override default values
 * @returns {Promise<Object>} Created project with related entities
 */
async function createProjectWithDefaults(models, owner, overrides = {}) {
  const project = await createProject(models, owner, overrides);

  // Create default issue types
  const issueTypes = await Promise.all([
    models.IssueType.create({ name: 'Task', projectId: project.id }),
    models.IssueType.create({ name: 'Bug', projectId: project.id }),
    models.IssueType.create({ name: 'Story', projectId: project.id }),
  ]);

  // Create default statuses
  const statuses = await Promise.all([
    models.IssueStatus.create({ name: 'To Do', order: 1, projectId: project.id }),
    models.IssueStatus.create({ name: 'In Progress', order: 2, projectId: project.id }),
    models.IssueStatus.create({ name: 'Done', order: 3, projectId: project.id }),
  ]);

  // Create default priorities
  const priorities = await Promise.all([
    models.Priority.create({ name: 'Low', order: 1, projectId: project.id }),
    models.Priority.create({ name: 'Medium', order: 2, projectId: project.id }),
    models.Priority.create({ name: 'High', order: 3, projectId: project.id }),
  ]);

  return {
    project,
    issueTypes,
    statuses,
    priorities,
  };
}

module.exports = {
  buildProjectData,
  createProject,
  createProjectWithDefaults,
  generateProjectKey,
};
