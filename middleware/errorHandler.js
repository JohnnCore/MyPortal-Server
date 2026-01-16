const crypto = require('crypto');
const { logger } = require('../lib/logger');

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  const errorId = crypto.randomUUID();

  // Structured error logging
  logger.error('Unhandled error', {
    errorId,
    requestId: req.requestId,
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    userId: req.user?.id,
  });

  // Determine if we should expose error details
  const isDev = process.env.NODE_ENV !== 'production';

  res.status(err.status || 500).json({
    status: 'error',
    error: {
      code: err.status || 500,
      message: isDev ? err.message : 'Internal server error',
      errorId, // Allow users to report this for debugging
    },
  });
};

module.exports = errorHandler;
