const { client } = require('../config/redis');
const { logger } = require('./logger');

// In-memory cache fallback with TTL support
const memoryCache = new Map();
let cleanupInterval = null;

// Start cleanup interval for expired memory cache entries
function startMemoryCacheCleanup() {
  if (cleanupInterval) return;

  cleanupInterval = setInterval(() => {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of memoryCache.entries()) {
      if (entry.expiresAt && entry.expiresAt <= now) {
        memoryCache.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug('Cleaned expired memory cache entries', { count: cleaned });
    }
  }, 60 * 1000); // Cleanup every minute

  cleanupInterval.unref();
}

/**
 * Check if Redis is available
 */
function isRedisAvailable() {
  return client && client.isOpen;
}

async function get(key) {
  // Try Redis first
  if (isRedisAvailable()) {
    try {
      const v = await client.get(key);
      if (!v) return null;
      try {
        return JSON.parse(v);
      } catch (err) {
        logger.error('Cache parse error: stored value is invalid JSON', {
          key,
          error: err.message,
          raw: typeof v === 'string' && v.length > 200 ? `${v.slice(0, 200)}...` : v,
        });
        return null;
      }
    } catch (redisErr) {
      logger.warn('Redis get failed, falling back to memory', {
        key,
        error: redisErr.message,
      });
    }
  }

  // Fallback to memory cache
  const entry = memoryCache.get(key);
  if (!entry) return null;

  // Check TTL
  if (entry.expiresAt && entry.expiresAt <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }

  return entry.value;
}

async function set(key, value, ttlSeconds) {
  const v = typeof value === 'string' ? value : JSON.stringify(value);

  // Try Redis first
  if (isRedisAvailable()) {
    try {
      if (ttlSeconds && ttlSeconds > 0) {
        await client.set(key, v, { EX: ttlSeconds });
      } else {
        await client.set(key, v);
      }
      return;
    } catch (redisErr) {
      logger.warn('Redis set failed, falling back to memory', {
        key,
        error: redisErr.message,
      });
    }
  }

  // Fallback to memory cache
  startMemoryCacheCleanup();
  const entry = {
    value: typeof value === 'string' ? JSON.parse(value) : value,
    expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
  };
  memoryCache.set(key, entry);
}

async function del(key) {
  // Try to delete from both Redis and memory
  const promises = [];

  if (isRedisAvailable()) {
    promises.push(
      client.del(key).catch((err) => {
        logger.warn('Redis del failed', { key, error: err.message });
      })
    );
  }

  // Always delete from memory cache too
  memoryCache.delete(key);

  await Promise.all(promises);
}

async function getOrSet(key, ttlSeconds, fetchFn) {
  const cached = await get(key);
  if (cached !== null) return cached;

  const fresh = await fetchFn();
  try {
    await set(key, fresh, ttlSeconds);
  } catch (err) {
    // log but don't throw set errors
    logger.warn('Cache write failed but fresh value retrieved', { key, error: err.message });
  }
  return fresh;
}

/**
 * Get cache stats for monitoring
 */
function getStats() {
  return {
    redisAvailable: isRedisAvailable(),
    memoryCacheSize: memoryCache.size,
  };
}

module.exports = { get, set, del, getOrSet, getStats, isRedisAvailable };
