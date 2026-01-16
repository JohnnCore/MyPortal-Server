/**
 * Issue Factory
 * Creates test issue data and instances
 */

/**
 * Generate random test issue data
 * @param {Object} overrides - Override default values
 * @returns {Object} Issue data
 */
function buildIssueData(overrides = {}) {
  const timestamp = Date.now();

  return {
    title: `Test Issue ${timestamp}`,
    description: 'A test issue for automated testing',
    ...overrides,
  };
}

/**
 * Create an issue in the database
 * @param {Object} models - Sequelize models
 * @param {Object} project - Project the issue belongs to
 * @param {Object} reporter - User who created the issue
 * @param {Object} options - Additional options (type, status, priority, assignee)
 * @param {Object} overrides - Override default values
 * @returns {Promise<Object>} Created issue
 */
async function createIssue(models, project, reporter, options = {}, overrides = {}) {
  const issueData = buildIssueData(overrides);

  // Get first available type/status/priority if not specified
  const type =
    options.type || (await models.IssueType.findOne({ where: { projectId: project.id } }));
  const status =
    options.status || (await models.IssueStatus.findOne({ where: { projectId: project.id } }));
  const priority =
    options.priority || (await models.Priority.findOne({ where: { projectId: project.id } }));

  // Generate issue key
  const count = await models.Issue.count({ where: { projectId: project.id } });
  const key = `${project.key}-${count + 1}`;

  const issue = await models.Issue.create({
    ...issueData,
    key,
    projectId: project.id,
    reporterId: reporter.id,
    assigneeId: options.assignee?.id || null,
    typeId: type?.id,
    statusId: status?.id,
    priorityId: priority?.id,
    createdBy: reporter.id,
  });

  return issue;
}

/**
 * Create multiple issues
 * @param {Object} models - Sequelize models
 * @param {Object} project - Project the issues belong to
 * @param {Object} reporter - User who created the issues
 * @param {number} count - Number of issues to create
 * @returns {Promise<Array>} Array of created issues
 */
async function createIssues(models, project, reporter, count) {
  const issues = [];
  for (let i = 0; i < count; i++) {
    const issue = await createIssue(
      models,
      project,
      reporter,
      {},
      {
        title: `Test Issue ${i + 1}`,
      }
    );
    issues.push(issue);
  }
  return issues;
}

module.exports = {
  buildIssueData,
  createIssue,
  createIssues,
};
