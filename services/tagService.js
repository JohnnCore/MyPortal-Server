/**
 * Tag Service Layer
 * Handles tag business logic
 */

class TagService {
  constructor(models) {
    this.Tag = models.Tag;
    this.Project = models.Project;
    this.Issue = models.Issue;
  }

  /**
   * Get all tags for a project
   */
  async getProjectTags(projectId) {
    return this.Tag.findAll({
      where: { projectId },
      order: [['name', 'ASC']],
    });
  }

  /**
   * Find or create a tag by name
   */
  async findOrCreate({ name, projectId, createdBy }) {
    const [tag] = await this.Tag.findOrCreate({
      where: { name: name.trim(), projectId },
      defaults: { name: name.trim(), projectId, createdBy },
    });
    return tag;
  }

  /**
   * Find tag by ID in project
   */
  async findById(tagId, projectId) {
    return this.Tag.findOne({
      where: { id: tagId, projectId },
    });
  }

  /**
   * Process tag array - resolves existing tags and creates new ones
   */
  async processTags(tags, projectId, createdBy) {
    if (!Array.isArray(tags)) return [];

    const tagInstances = await Promise.all(
      tags.map(async (tag) => {
        // Existing tag by ID
        if (tag && Number.isInteger(tag.id) && tag.id > 0) {
          const existing = await this.findById(tag.id, projectId);
          if (!existing) {
            throw new Error(`Tag id ${tag.id} not found for project ${projectId}`);
          }
          return existing;
        }

        // New tag (negative/zero ID signals creation from frontend)
        if (tag && Number.isInteger(tag.id) && tag.id <= 0) {
          if (!tag.name) {
            throw new Error(`Tag with temporary id ${tag.id} must include a name`);
          }
          return this.findOrCreate({
            name: tag.name,
            projectId,
            createdBy,
          });
        }

        // Tag by name only
        if (tag && typeof tag.name === 'string' && tag.name.trim()) {
          return this.findOrCreate({
            name: tag.name,
            projectId,
            createdBy,
          });
        }

        throw new Error('Each tag must have either a positive id or a name');
      })
    );

    return tagInstances;
  }

  /**
   * Attach tags to an issue
   */
  async attachTagsToIssue(issueId, tags, projectId, createdBy) {
    const issue = await this.Issue.findByPk(issueId);
    if (!issue) {
      return { success: false, error: 'Issue not found' };
    }

    // Use provided projectId or get from issue
    const resolvedProjectId = projectId || issue.projectId;

    // Reuse existing tag processing logic to resolve or create tags
    const tagInstances = await this.processTags(tags, resolvedProjectId, createdBy);

    await issue.setTags(tagInstances);

    // Return updated issue with tags
    const updatedIssue = await this.Issue.findByPk(issueId, {
      include: ['tags'],
    });

    return { success: true, issue: updatedIssue };
  }
}

module.exports = TagService;
