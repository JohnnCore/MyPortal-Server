module.exports = async () => {
  const { logger } = require('./lib/logger');
  const sequelize = require('./config/database');
  const { closeRedis } = require('./config/redis');

  try {
    logger.info('Global teardown: closing DB');
    if (sequelize && typeof sequelize.close === 'function') {
      await sequelize.close();
      logger.info('Global teardown: DB connection closed');
    }
  } catch (err) {
    logger.warn('Global teardown DB close failed', { error: err.message });
  }

  try {
    await closeRedis();
    logger.info('Global teardown: Redis closed');
  } catch (err) {
    logger.warn('Global teardown: Redis close failed', { error: err.message });
  }

  return Promise.resolve();
};
