const app = require('./app');
const sequelize = require('./config/database');
const { logger } = require('./lib/logger');
const { initRedis, closeRedis } = require('./config/redis');
require('dotenv').config();

const PORT = process.env.PORT || 4000;

// Configuration for optional Redis
const REDIS_REQUIRED = process.env.REDIS_REQUIRED === 'true';

// Graceful shutdown timeout (default: 30 seconds)
const SHUTDOWN_TIMEOUT_MS = parseInt(process.env.SHUTDOWN_TIMEOUT_MS, 10) || 30000;

let server = null;
let shutdownPromise = null;

/**
 * Graceful shutdown handler
 * Properly closes server, database, and Redis connections
 */
async function gracefulShutdown(signal) {
  if (shutdownPromise) {
    logger.warn('Shutdown already in progress, ignoring signal', { signal });
    return shutdownPromise;
  }

  // Wrap the shutdown sequence in a Promise so concurrent callers
  // all await the same work and the sequence runs exactly once.
  shutdownPromise = (async () => {
    logger.info(`${signal} received, starting graceful shutdown`);

    // Set a timeout to force exit if shutdown takes too long
    const forceExitTimeout = setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);

    // Ensure the shutdown timer doesn't keep the process alive unnecessarily
    if (typeof forceExitTimeout.unref === 'function') {
      forceExitTimeout.unref();
    }

    try {
      // Stop accepting new connections
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((err) => {
            if (err) {
              logger.error('Error closing HTTP server', { error: err.message });
              reject(err);
            } else {
              logger.info('HTTP server closed - no longer accepting connections');
              resolve();
            }
          });
        });
      }

      // Close database connections
      if (sequelize && typeof sequelize.close === 'function') {
        await sequelize.close();
        logger.info('Database connections closed');
      }

      // Close Redis connection
      try {
        await closeRedis();
      } catch (redisErr) {
        logger.warn('Error closing Redis connection', { error: redisErr.message });
      }

      clearTimeout(forceExitTimeout);
      logger.info('Graceful shutdown completed');
      process.exit(0);
    } catch (err) {
      clearTimeout(forceExitTimeout);
      logger.error('Error during graceful shutdown', {
        error: err.message,
        stack: err.stack,
      });
      process.exit(1);
    }
  })();

  return shutdownPromise;
}

// Register shutdown handlers
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', {
    error: err.message,
    stack: err.stack,
  });
  gracefulShutdown('uncaughtException');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : reason,
    stack: reason instanceof Error ? reason.stack : undefined,
  });
  // Don't exit on unhandled rejections, but log them
});

(async () => {
  try {
    // Validate critical environment variables early to fail fast in misconfigured deployments
    const requiredEnv = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];
    for (const v of requiredEnv) {
      if (!process.env[v]) {
        throw new Error(`Missing required environment variable: ${v}`);
      }
    }

    // Disallow FORCE_SYNC in production to avoid accidental destructive schema changes
    if (process.env.NODE_ENV === 'production' && process.env.FORCE_SYNC === 'true') {
      throw new Error('FORCE_SYNC=true is not allowed in production. Use migrations instead.');
    }

    await sequelize.authenticate();
    logger.info('Database connected');

    // In production we expect migrations to be run separately.
    // WARNING: `sequelize.sync()` can perform destructive schema changes and may
    // cause data loss in production environments, especially when used with
    // options like `alter: true` or `force: true`. For that reason we only run
    // `sync()` automatically in non-production environments or when
    // FORCE_SYNC=true is set (for local dev convenience and testing).
    if (process.env.NODE_ENV !== 'production' || process.env.FORCE_SYNC === 'true') {
      await sequelize.sync();
      logger.info('Database synced (sync() called)');
    } else {
      logger.info('Running without sequelize.sync(); use migrations in production');
    }

    // Initialize Redis with graceful degradation
    // If REDIS_REQUIRED=true, server will fail to start if Redis is unavailable
    // Otherwise, server starts with in-memory fallback
    try {
      await initRedis();
      logger.info('Redis initialized');
    } catch (redisErr) {
      if (REDIS_REQUIRED) {
        logger.error('Redis connection required but failed', { error: redisErr.message });
        throw redisErr;
      }
      logger.warn('Redis unavailable - using in-memory cache fallback', {
        error: redisErr.message,
        warning: 'Cache will not persist across restarts and is not shared between instances',
      });
    }

    server = app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`, {
        port: PORT,
        nodeEnv: process.env.NODE_ENV || 'development',
        pid: process.pid,
      });
    });

    // Handle server errors
    server.on('error', (err) => {
      logger.error('Server error', { error: err.message, stack: err.stack });
      gracefulShutdown('serverError');
    });
  } catch (err) {
    logger.error('Unable to start server', {
      error: err.message,
      stack: err.stack,
    });
    // Attempt graceful shutdown: close DB connection before exiting so
    // container orchestrators receive a clean exit and resources are freed.
    try {
      if (sequelize && typeof sequelize.close === 'function') {
        await sequelize.close();
        logger.info('Database connection closed during shutdown');
      }
    } catch (closeErr) {
      logger.warn('Error while closing DB connection during shutdown', {
        error: closeErr && closeErr.message,
        stack: closeErr && closeErr.stack,
      });
    }

    // Ensure logs flush then exit with non-zero code for orchestrators.
    process.nextTick(() => process.exit(1));
  }
})();
