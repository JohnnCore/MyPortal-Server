/**
 * Invite Service Layer
 * Handles project invitation business logic
 */

const crypto = require('crypto');
const { withTransaction } = require('../lib/withTransaction');

class InviteService {
  constructor(models) {
    this.Project = models.Project;
    this.ProjectInvite = models.ProjectInvite;
    this.User = models.User;
  }

  /**
   * Check if user has permission to manage invites for a project
   */
  async canManageInvites(projectId, userId) {
    const project = await this.Project.findByPk(projectId);
    if (!project) return { allowed: false, error: 'Project not found' };

    const isLead = project.leadId === userId || project.createdBy === userId;
    const members = await project.getMembers({ where: { id: userId } });
    const isMember = Array.isArray(members) && members.length > 0;

    return { allowed: isLead || isMember, project };
  }

  /**
   * Generate a secure invite token
   */
  generateToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Calculate expiration date
   */
  calculateExpiration(expiresDays = 7) {
    return new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000);
  }

  /**
   * Create a project invite
   */
  async createInvite({ projectId, email, expiresDays, maxUses, createdBy }) {
    const token = this.generateToken();
    const expiresAt = this.calculateExpiration(expiresDays);

    return this.ProjectInvite.create({
      projectId,
      token,
      email: email || null,
      expiresAt,
      maxUses: maxUses || 1,
      createdBy,
    });
  }

  /**
   * Find invite by token
   */
  async findByToken(token) {
    return this.ProjectInvite.findOne({ where: { token } });
  }

  /**
   * Validate invite is usable
   */
  validateInvite(invite, userEmail = null) {
    if (!invite) {
      return { valid: false, error: 'Invite not found' };
    }

    if (invite.expiresAt && invite.expiresAt < new Date()) {
      return { valid: false, error: 'Invite expired' };
    }

    if (invite.maxUses && invite.usesCount >= invite.maxUses) {
      return { valid: false, error: 'Invite no longer valid' };
    }

    if (invite.email && userEmail && invite.email.toLowerCase() !== userEmail.toLowerCase()) {
      return {
        valid: false,
        error: 'This invite is for a different email address',
      };
    }

    return { valid: true };
  }

  /**
   * Accept an invite and add user to project
   * Uses transaction to ensure atomic operation
   */
  async acceptInvite(invite, userId) {
    return withTransaction(async (t) => {
      const project = await this.Project.findByPk(invite.projectId, { transaction: t });
      if (!project) {
        return { success: false, error: 'Project not found' };
      }

      // Add user to project members
      await project.addMember(userId, { transaction: t });

      // Increment use count
      invite.usesCount = (invite.usesCount || 0) + 1;
      invite.usedBy = userId;
      await invite.save({ transaction: t });

      return { success: true, project };
    });
  }

  /**
   * List invites for a project
   */
  async listInvites(projectId) {
    return this.ProjectInvite.findAll({
      where: { projectId },
      include: [
        { model: this.User, as: 'creatorUser', attributes: ['id', 'username'] },
        { model: this.User, as: 'usedUser', attributes: ['id', 'username'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }
}

module.exports = InviteService;
