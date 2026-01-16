/**
 * Request Timeout Middleware
 * Prevents requests from hanging indefinitely
 */

const { logger } = require('../lib/logger');

// Default timeout: 30 seconds
const DEFAULT_TIMEOUT_MS = parseInt(process.env.REQUEST_TIMEOUT_MS, 10) || 30000;

/**
 * Create timeout middleware with configurable duration
 * @param {number} timeoutMs - Timeout in milliseconds
 * @returns {Function} Express middleware
 */
function createTimeoutMiddleware(timeoutMs = DEFAULT_TIMEOUT_MS) {
  return (req, res, next) => {
    // Set the timeout on the response
    const timeoutId = setTimeout(() => {
      if (!res.headersSent) {
        logger.warn('Request timeout', {
          requestId: req.requestId,
          path: req.path,
          method: req.method,
          timeoutMs,
        });

        res.status(503).json({
          status: 'error',
          error: {
            code: 503,
            message: 'Request timeout - the server took too long to respond',
          },
        });
      }
    }, timeoutMs);

    // Ensure the timeout does not keep the Node.js event loop alive
    if (typeof timeoutId.unref === 'function') {
      timeoutId.unref();
    }

    // Clear timeout when response finishes
    res.on('finish', () => clearTimeout(timeoutId));
    res.on('close', () => clearTimeout(timeoutId));

    next();
  };
}

// Export default middleware and factory
module.exports = createTimeoutMiddleware;
module.exports.DEFAULT_TIMEOUT_MS = DEFAULT_TIMEOUT_MS;
