const { createClient } = require('redis');
const { logger } = require('../lib/logger');

// Get Redis URL with validation - use default only if valid
const getRedisUrl = () => {
  const envUrl = process.env.REDIS_URL;

  if (envUrl && envUrl.trim()) {
    try {
      new URL(envUrl);
      return envUrl;
    } catch {
      logger.warn('Invalid REDIS_URL format, using default');
    }
  }
  return 'redis://127.0.0.1:6379';
};

const url = getRedisUrl();
const client = createClient({ url });
let connectPromise = null;

// Connection retry/backoff configuration (override with env vars in prod)
const MAX_RETRIES = Number.parseInt(process.env.REDIS_CONNECT_MAX_RETRIES || '5', 10);
const INITIAL_BACKOFF_MS = Number.parseInt(process.env.REDIS_CONNECT_BACKOFF_MS || '100', 10);
const MAX_BACKOFF_MS = Number.parseInt(process.env.REDIS_CONNECT_MAX_BACKOFF_MS || '2000', 10);
const BACKOFF_FACTOR = Number.parseFloat(process.env.REDIS_CONNECT_BACKOFF_FACTOR || '2');

client.on('error', (err) => {
  logger.error('Redis Client Error', err);
});

client.on('ready', () => {
  logger.info('Redis client ready');
});

async function initRedis() {
  // Prevent concurrent connect attempts: if a connect is already in
  // progress return the same promise. This avoids multiple callers
  // racing to call `client.connect()` before the first completes.
  if (client.isOpen) return client;

  // Fast path: another caller already started connecting.
  if (connectPromise) return connectPromise;

  // Create the connection promise and assign it immediately to avoid
  // a race where multiple callers create separate connect attempts.
  const promise = (async () => {
    try {
      // Re-check in case the client opened between the first check
      // and creating this promise.
      if (client.isOpen) return client;

      // Attempt to connect with retries and exponential backoff to avoid
      // tight reconnect loops during outages. This keeps behavior
      // configurable for production via env vars.
      async function delay(ms) {
        return new Promise((res) => setTimeout(res, ms));
      }

      let attempt = 0;
      let backoff = INITIAL_BACKOFF_MS;
      while (true) {
        try {
          await client.connect();
          break;
        } catch (err) {
          attempt += 1;
          if (attempt >= MAX_RETRIES) {
            // Exhausted retries — rethrow so callers can decide how to handle
            throw err;
          }
          logger.warn('Redis connect attempt failed, retrying', {
            attempt,
            maxRetries: MAX_RETRIES,
            delayMs: Math.min(backoff, MAX_BACKOFF_MS),
            error: err.message,
          });
          await delay(Math.min(backoff, MAX_BACKOFF_MS));
          backoff = Math.min(backoff * BACKOFF_FACTOR, MAX_BACKOFF_MS);
          // If client became open while waiting, return it.
          if (client.isOpen) return client;
        }
      }
      logger.info('Connected to Redis at', url);
      return client;
    } catch (err) {
      logger.error('Failed to connect to Redis', err);
      throw err;
    } finally {
      // Clear the promise so retries can be attempted later if needed
      connectPromise = null;
    }
  })();

  connectPromise = promise;
  return promise;
}

/**
 * Gracefully close Redis connection
 */
async function closeRedis() {
  if (client.isOpen) {
    await client.quit();
    logger.info('Redis connection closed');
  }
}

module.exports = { client, initRedis, closeRedis };
