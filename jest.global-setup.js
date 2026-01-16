const path = require('path');
require('dotenv').config({ path: path.resolve(process.cwd(), '.env') });

module.exports = async () => {
  // Ensure test environment
  process.env.NODE_ENV = 'test';
  // Provide helpful log
  // Initialize DB and Redis so all workers can use isolated test DBs safely
  const { initRedis } = require('./config/redis');
  const { logger } = require('./lib/logger');

  // Derive the target DB name the same way as config/database.js
  const baseDb = process.env.DB_NAME || 'database';

  // If using Postgres and not using a single DATABASE_URL, ensure the DB(s) exist
  // NOTE: `globalSetup` runs before workers and does not have access to `JEST_WORKER_ID`.
  // Pre-create a sensible range of per-worker test DBs (1..cpus) so workers can connect.
  if (!process.env.DATABASE_URL && (process.env.DB_DIALECT || 'postgres') === 'postgres') {
    const { Client } = require('pg');
    const os = require('os');
    const maxWorkers =
      parseInt(process.env.MAX_WORKERS || process.env.JEST_MAX_WORKERS || os.cpus().length, 10) ||
      2;
    const adminClient = new Client({
      user: process.env.DB_USER || '',
      password: process.env.DB_PASS || '',
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_TEMPLATE || 'postgres',
    });

    try {
      await adminClient.connect();
      const { Sequelize } = require('sequelize');
      for (let i = 1; i <= maxWorkers; i++) {
        const dbToCreate = `${baseDb}_test_${i}`;
        try {
          const check = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [
            dbToCreate,
          ]);
          if (check.rowCount === 0) {
            logger.info('Global setup: creating test database', { db: dbToCreate });
            await adminClient.query(`CREATE DATABASE "${dbToCreate}"`);
          }
          // Also ensure the database schema is created for each worker DB
          try {
            const tmp = new Sequelize(
              dbToCreate,
              process.env.DB_USER || '',
              process.env.DB_PASS || '',
              {
                host: process.env.DB_HOST || 'localhost',
                port: process.env.DB_PORT || 5432,
                dialect: 'postgres',
                logging: false,
              }
            );
            await tmp.authenticate();
            await tmp.sync({ force: true });
            await tmp.close();
            logger.info('Global setup: synced schema for test DB', { db: dbToCreate });
          } catch (err) {
            logger.warn('Global setup: could not sync schema for test DB', {
              db: dbToCreate,
              error: err.message,
            });
          }
        } catch (err) {
          logger.warn('Global setup: could not create one of the test DBs, continuing', {
            db: dbToCreate,
            error: err.message,
          });
        }
      }
    } catch (err) {
      logger.warn('Global setup: postgres admin connection failed, continuing', {
        error: err.message,
      });
    } finally {
      try {
        await adminClient.end();
      } catch (e) {
        logger.warn('Global setup: error closing admin DB connection', { error: e.message });
      }
    }
  }

  // Now require the sequelize instance (it will use the computed DB name)
  const sequelize = require('./config/database');

  try {
    logger.info('Global setup: authenticating DB');
    await sequelize.authenticate();
    // Use sync in tests to create schema quickly per worker
    await sequelize.sync({ force: true });
    logger.info('Global setup: database synced');
  } catch (err) {
    logger.error('Global setup DB error', { error: err.message, stack: err.stack });
    throw err;
  }

  try {
    await initRedis();
    logger.info('Global setup: redis initialized');
  } catch (err) {
    logger.warn('Global setup: redis unavailable, continuing with in-memory cache', {
      error: err.message,
    });
  }

  // Expose a flag file path so globalTeardown can use it if needed
  return Promise.resolve();
};
