/**
 * Comment Service Layer
 * Handles issue comment business logic
 */

class CommentService {
  constructor(models) {
    this.IssueComment = models.IssueComment;
    this.Issue = models.Issue;
    this.User = models.User;
  }

  /**
   * Create a comment on an issue
   */
  async createComment({ issueId, userId, content }) {
    // Validate issue exists
    const issue = await this.Issue.findByPk(issueId);
    if (!issue) {
      return { success: false, error: 'Issue not found' };
    }

    // Validate user exists
    const user = await this.User.findByPk(userId);
    if (!user) {
      return { success: false, error: 'User not found' };
    }

    // Create comment
    const comment = await this.IssueComment.create({
      issueId,
      userId,
      content,
      createdBy: userId,
    });

    // Return with user info
    const commentWithUser = await this.IssueComment.findByPk(comment.id, {
      include: [{ model: this.User, as: 'user', attributes: ['id', 'username'] }],
    });

    return { success: true, comment: commentWithUser };
  }

  /**
   * Get all comments for an issue
   */
  async getComments(issueId, { limit, offset } = {}) {
    const queryOptions = {
      where: { issueId },
      include: [
        {
          model: this.User,
          as: 'user',
          attributes: ['id', 'username'],
        },
      ],
      order: [['createdAt', 'ASC']],
    };

    if (limit) {
      queryOptions.limit = limit;
      queryOptions.offset = offset || 0;
    }

    const comments = await this.IssueComment.findAll(queryOptions);
    const totalCount = await this.IssueComment.count({ where: { issueId } });

    return { comments, totalCount };
  }
}

module.exports = CommentService;
