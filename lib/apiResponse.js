/**
 * API Response Helpers
 *
 * Provides consistent response formatting across all endpoints
 */

/**
 * Send a success response
 *
 * @param {Response} res - Express response object
 * @param {Object} options - Response options
 * @param {any} options.data - Response data
 * @param {string} [options.message] - Success message
 * @param {Object} [options.pagination] - Pagination metadata
 * @param {number} [options.status=200] - HTTP status code
 *
 * @example
 * sendSuccess(res, { data: user, message: 'User created', status: 201 });
 */
function sendSuccess(res, { data, message, pagination, status = 200 }) {
  const response = {
    status: 'success',
    data,
  };

  if (message) {
    response.message = message;
  }

  if (pagination) {
    response.pagination = pagination;
  }

  return res.status(status).json(response);
}

/**
 * Send an error response
 *
 * @param {Response} res - Express response object
 * @param {Object} options - Error options
 * @param {number} options.code - HTTP status code
 * @param {string} options.message - Error message
 * @param {string} [options.errorId] - Unique error ID for debugging
 * @param {any} [options.details] - Additional error details (dev only)
 *
 * @example
 * sendError(res, { code: 404, message: 'User not found' });
 * sendError(res, { code: 400, message: 'Validation failed', details: errors });
 */
function sendError(res, { code, message, errorId, details }) {
  const error = {
    code,
    message,
  };

  if (errorId) {
    error.errorId = errorId;
  }

  // Only include details in non-production
  if (details && process.env.NODE_ENV !== 'production') {
    error.details = details;
  }

  return res.status(code).json({
    status: 'error',
    error,
  });
}

/**
 * Common error responses
 */
const errors = {
  badRequest: (res, message = 'Bad request', details) =>
    sendError(res, { code: 400, message, details }),

  unauthorized: (res, message = 'Unauthorized') => sendError(res, { code: 401, message }),

  forbidden: (res, message = 'Forbidden') => sendError(res, { code: 403, message }),

  notFound: (res, resource = 'Resource') =>
    sendError(res, { code: 404, message: `${resource} not found` }),

  conflict: (res, message = 'Resource already exists') => sendError(res, { code: 409, message }),

  validationError: (res, errors) =>
    sendError(res, {
      code: 422,
      message: 'Validation failed',
      details: errors,
    }),

  serverError: (res, errorId, message = 'Internal server error') =>
    sendError(res, { code: 500, message, errorId }),
};

/**
 * Create a custom API error that can be thrown and caught by error handler
 */
class ApiError extends Error {
  constructor(code, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = code; // For compatibility with error handler
    this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = 'Unauthorized') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Forbidden') {
    return new ApiError(403, message);
  }

  static notFound(resource = 'Resource') {
    return new ApiError(404, `${resource} not found`);
  }

  static conflict(message) {
    return new ApiError(409, message);
  }

  static validation(errors) {
    return new ApiError(422, 'Validation failed', errors);
  }
}

module.exports = {
  sendSuccess,
  sendError,
  errors,
  ApiError,
};
