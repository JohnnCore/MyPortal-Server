/**
 * Structured JSON logger for production-ready logging
 * Provides consistent log format with request correlation
 */

const crypto = require('crypto');

const LOG_LEVELS = {
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug',
};

/**
 * Create a structured log entry
 */
function createLogEntry(level, message, meta = {}) {
  return {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  };
}

/**
 * Logger instance with methods for each log level
 */
const logger = {
  // Global toggle to enable/disable logging at runtime
  enabled: false,

  // Helper to set enabled flag
  setEnabled(val) {
    this.enabled = !!val;
  },

  error(message, meta = {}) {
    if (!this.enabled) return;
    const { skipLogging, ...cleanMeta } = meta;
    if (skipLogging) return;
    const entry = createLogEntry(LOG_LEVELS.ERROR, message, cleanMeta);
    console.error(JSON.stringify(entry));
  },

  warn(message, meta = {}) {
    if (!this.enabled) return;
    const { skipLogging, ...cleanMeta } = meta;
    if (skipLogging) return;
    const entry = createLogEntry(LOG_LEVELS.WARN, message, cleanMeta);
    console.warn(JSON.stringify(entry));
  },

  info(message, meta = {}) {
    if (!this.enabled) return;
    const { skipLogging, ...cleanMeta } = meta;
    if (skipLogging) return;
    const entry = createLogEntry(LOG_LEVELS.INFO, message, cleanMeta);
    console.log(JSON.stringify(entry));
  },

  debug(message, meta = {}) {
    if (!this.enabled) return;
    const { skipLogging, ...cleanMeta } = meta;
    if (skipLogging) return;
    if (process.env.NODE_ENV !== 'production') {
      const entry = createLogEntry(LOG_LEVELS.DEBUG, message, cleanMeta);
      console.log(JSON.stringify(entry));
    }
  },
};

/**
 * Request logging middleware
 * Adds requestId for correlation and logs request/response details
 */
function requestLogger(req, res, next) {
  // Generate unique request ID for correlation
  req.requestId = crypto.randomUUID();
  const start = Date.now();

  // Log request
  logger.info('Incoming request', {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    query: req.query,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  // Log response on finish
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logMeta = {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      userId: req.user?.id,
    };

    if (res.statusCode >= 500) {
      logger.error('Request completed with server error', logMeta);
    } else if (res.statusCode >= 400) {
      logger.warn('Request completed with client error', logMeta);
    } else {
      logger.info('Request completed', logMeta);
    }
  });

  next();
}

module.exports = {
  logger,
  requestLogger,
  LOG_LEVELS,
};
