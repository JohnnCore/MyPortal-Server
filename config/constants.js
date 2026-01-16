/**
 * Application constants - centralized configuration values
 * Avoid magic numbers and strings throughout the codebase
 */

module.exports = {
  AUTH: {
    JWT_EXPIRY: '15m',
    REFRESH_EXPIRY: '7d',
    COOKIE_MAX_AGE_MS: 15 * 60 * 1000, // 15 minutes in milliseconds
    REFRESH_COOKIE_MAX_AGE_MS: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    CSRF_MAX_AGE_MS: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
    // Account lockout settings (can be overridden via env vars)
    MAX_FAILED_LOGIN_ATTEMPTS: parseInt(process.env.MAX_FAILED_LOGIN_ATTEMPTS, 10) || 5,
    ACCOUNT_LOCKOUT_MINUTES: parseInt(process.env.ACCOUNT_LOCKOUT_MINUTES, 10) || 15,
  },

  RATE_LIMIT: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100,
    AUTH_MAX_REQUESTS: 10,
  },

  PAGINATION: {
    DEFAULT_LIMIT: 50,
    MAX_LIMIT: 100,
    // Absolute maximum to prevent abuse
    ABSOLUTE_MAX_LIMIT: 500,
  },

  ISSUE_KEY: {
    MAX_GENERATION_ATTEMPTS: 10,
  },

  VALIDATION: {
    // Password requirements
    PASSWORD_MIN_LENGTH: 8,
    PASSWORD_MAX_LENGTH: 128,
    // Password strength (zxcvbn score 0-4, 3+ recommended for production)
    PASSWORD_MIN_STRENGTH: parseInt(process.env.PASSWORD_MIN_STRENGTH, 10) || 3,
    // Require between 8 and 128 chars, at least one lower, one upper,
    // one digit and one special char from the allowed set. The final
    // pattern enforces the full-string match and length.
    PASSWORD_REGEX:
      /^(?=.{8,128}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]+$/,
    PASSWORD_MESSAGE:
      'Password must be 8-128 characters with uppercase, lowercase, number, and special character (@$!%*?&)',

    // Field length limits
    USERNAME_MIN_LENGTH: 3,
    USERNAME_MAX_LENGTH: 50,
    EMAIL_MAX_LENGTH: 255,
    ISSUE_TITLE_MAX_LENGTH: 255,
    ISSUE_DESCRIPTION_MAX_LENGTH: 10000,
    ISSUE_KEY_MAX_LENGTH: 20,
    PROJECT_NAME_MAX_LENGTH: 100,
    PROJECT_KEY_MAX_LENGTH: 10,
    TAG_NAME_MAX_LENGTH: 50,
    COMMENT_MAX_LENGTH: 5000,
  },

  META_TTL: parseInt(process.env.META_CACHE_TTL_SECONDS, 10) || 1 * 60 * 60 * 24, // 24 hours in seconds

  // Server timeouts
  TIMEOUTS: {
    REQUEST_MS: parseInt(process.env.REQUEST_TIMEOUT_MS, 10) || 30000, // 30 seconds
    SHUTDOWN_MS: parseInt(process.env.SHUTDOWN_TIMEOUT_MS, 10) || 30000, // 30 seconds
  },
};
