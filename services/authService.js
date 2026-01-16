/**
 * Auth Service Layer
 * Handles authentication business logic
 */

const jwt = require('jsonwebtoken');
const { AUTH } = require('../config/constants');

class AuthService {
  constructor(models) {
    this.User = models.User;
  }

  /**
   * Generate a refresh token for long-lived sessions
   */
  generateRefreshToken(user) {
    const refreshSecret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
    return jwt.sign({ id: user.id, username: user.username }, refreshSecret, {
      expiresIn: AUTH.REFRESH_EXPIRY,
    });
  }

  /**
   * Find user by username
   */
  async findByUsername(username) {
    return this.User.findOne({ where: { username } });
  }

  /**
   * Find user by email (normalized)
   */
  async findByEmail(email) {
    const normalizedEmail = email.toLowerCase();
    return this.User.findOne({ where: { email: normalizedEmail } });
  }

  /**
   * Find user by email with password included
   */
  async findByEmailWithPassword(email) {
    const normalizedEmail = email.toLowerCase();
    return this.User.findOne({
      where: { email: normalizedEmail },
      attributes: { include: ['password', 'failedLoginAttempts', 'lockoutUntil'] },
    });
  }

  /**
   * Create a new user
   */
  async createUser({ username, email, password }) {
    const normalizedEmail = email.toLowerCase();
    return this.User.create({
      username,
      email: normalizedEmail,
      password,
    });
  }

  /**
   * Generate JWT token for user
   */
  generateToken(user) {
    return jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET, {
      expiresIn: AUTH.JWT_EXPIRY,
    });
  }

  /**
   * Format user response (exclude sensitive data)
   */
  formatUserResponse(user) {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Check if username exists
   */
  async usernameExists(username) {
    const user = await this.findByUsername(username);
    return !!user;
  }

  /**
   * Check if email exists
   */
  async emailExists(email) {
    const user = await this.findByEmail(email);
    return !!user;
  }
}

module.exports = AuthService;
