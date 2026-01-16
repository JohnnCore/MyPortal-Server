const { DataTypes } = require('sequelize');
const sequelize = require('../../config/database');
const bcrypt = require('bcryptjs');

// Configurable bcrypt rounds via environment (default: 12 for production-grade security)
const SALT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;

// Account lockout configuration
const MAX_FAILED_ATTEMPTS = parseInt(process.env.MAX_FAILED_LOGIN_ATTEMPTS, 10) || 5;
const LOCKOUT_DURATION_MINUTES = parseInt(process.env.ACCOUNT_LOCKOUT_MINUTES, 10) || 15;

const User = sequelize.define(
  'User',
  {
    username: {
      type: DataTypes.STRING(50),
      unique: true,
      allowNull: false,
      validate: {
        len: [3, 50],
        is: /^[a-zA-Z0-9_-]+$/,
      },
    },
    email: {
      type: DataTypes.STRING(255),
      unique: true,
      allowNull: false,
      validate: {
        isEmail: true,
        len: [1, 255],
      },
    },
    password: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        len: [8, 255],
      },
    },
    failedLoginAttempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
    },
    lockoutUntil: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    defaultScope: {
      attributes: { exclude: ['password', 'failedLoginAttempts', 'lockoutUntil'] },
    },
  }
);

/**
 * Check if the account is currently locked
 */
User.prototype.isLocked = function () {
  if (!this.lockoutUntil) {
    return false;
  }
  return this.lockoutUntil > new Date();
};

/**
 * Increment failed login attempts and lock account if threshold reached
 */
User.prototype.incrementFailedAttempts = async function () {
  this.failedLoginAttempts += 1;

  if (this.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
    // Lock account for configured duration
    this.lockoutUntil = new Date(Date.now() + LOCKOUT_DURATION_MINUTES * 60 * 1000);
  }

  await this.save({ hooks: false }); // Skip password rehashing
};

/**
 * Reset failed attempts on successful login
 */
User.prototype.resetFailedAttempts = async function () {
  if (this.failedLoginAttempts > 0 || this.lockoutUntil) {
    this.failedLoginAttempts = 0;
    this.lockoutUntil = null;
    await this.save({ hooks: false }); // Skip password rehashing
  }
};

User.beforeCreate(async (user) => {
  // Ensure email is lower case
  if (user.email) {
    user.email = user.email.toLowerCase();
  }

  // Hash password before saving
  const p = await bcrypt.hash(user.password, SALT_ROUNDS);
  user.password = p;
});

// Ensure email normalization and re-hash when password changes
User.beforeUpdate(async (user) => {
  if (user.email) {
    user.email = user.email.toLowerCase();
  }

  if (user.changed && user.changed('password')) {
    const p = await bcrypt.hash(user.password, SALT_ROUNDS);
    user.password = p;
  }
});

// Compare password method
User.prototype.comparePassword = async function (password) {
  return bcrypt.compare(password, this.password);
};

User.prototype.toJSON = function () {
  const values = Object.assign({}, this.get());
  delete values.password;
  return values;
};

module.exports = User;
