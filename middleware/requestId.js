/**
 * Request ID Middleware
 * Adds a unique request ID to each request for tracing and debugging
 *
 * The ID is:
 * - Read from X-Request-ID header if provided (for distributed tracing)
 * - Generated using crypto.randomUUID() if not provided
 * - Attached to req.requestId
 * - Added to response headers as X-Request-ID
 */

const crypto = require('crypto');

/**
 * Middleware that attaches a request ID to each request
 * @returns {Function} Express middleware
 */
function requestIdMiddleware(req, res, next) {
  // Use existing request ID from header (for distributed tracing)
  // or generate a new one
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();

  // Attach to request object
  req.requestId = requestId;

  // Add to response headers for client-side correlation
  res.setHeader('X-Request-ID', requestId);

  next();
}

module.exports = requestIdMiddleware;
