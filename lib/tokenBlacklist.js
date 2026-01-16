/**
 * Token Blacklist Service
 * Provides server-side token invalidation for secure logout
 *
 * Uses Redis as primary store with in-memory fallback
 * Tokens are stored until their natural expiration time
 */

const crypto = require('crypto');
const { isRedisAvailable, set, get } = require('./cache');
const { logger } = require('./logger');
const jwt = require('jsonwebtoken');

// In-memory fallback when Redis is unavailable
// Uses a Map with automatic cleanup of expired entries
const memoryBlacklist = new Map();
let cleanupInterval = null;

// Cleanup interval for memory blacklist (5 minutes)
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Start memory cleanup interval
 */
function startCleanupInterval() {
  if (cleanupInterval) return;

  cleanupInterval = setInterval(() => {
    const now = Date.now();
    let cleaned = 0;

    for (const [token, expiry] of memoryBlacklist.entries()) {
      if (expiry <= now) {
        memoryBlacklist.delete(token);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug('Cleaned expired tokens from memory blacklist', { count: cleaned });
    }
  }, CLEANUP_INTERVAL_MS);

  // Don't prevent process from exiting
  cleanupInterval.unref();
}

/**
 * Add a token to the blacklist
 * Token will be stored until its natural expiration
 *
 * @param {string} token - JWT token to blacklist
 * @returns {Promise<boolean>} - true if successfully blacklisted
 */
async function blacklistToken(token) {
  if (!token) return false;

  try {
    // Decode token to get expiration time (don't verify - it might be expired)
    const decoded = jwt.decode(token);
    if (!decoded || !decoded.exp) {
      logger.warn('Cannot blacklist token without expiration');
      return false;
    }
    // Calculate TTL in seconds (time until token expires)
    const now = Math.floor(Date.now() / 1000);
    const ttl = decoded.exp - now;

    // If token already expired, no need to blacklist
    if (ttl <= 0) {
      return true;
    }

    // Create a unique key using token hash to save space
    const tokenKey = `blacklist:${hashToken(token)}`;

    if (isRedisAvailable()) {
      try {
        await set(tokenKey, '1', ttl);
        logger.debug('Token blacklisted in Redis', { ttl });
        return true;
      } catch (redisErr) {
        logger.warn('Redis blacklist failed, using memory fallback', {
          error: redisErr.message,
        });
      }
    }

    // Fallback to memory
    startCleanupInterval();
    const expiryMs = decoded.exp * 1000;
    // Store numeric expiry for token hashes (legacy style)
    memoryBlacklist.set(hashToken(token), expiryMs);
    logger.debug('Token blacklisted in memory', { ttl });
    return true;
  } catch (err) {
    logger.error('Failed to blacklist token', { error: err.message });
    return false;
  }
}

/**
 * Check if a token is blacklisted
 *
 * @param {string} token - JWT token to check
 * @returns {Promise<boolean>} - true if token is blacklisted
 */
async function isBlacklisted(token) {
  if (!token) return false;

  const tokenHash = hashToken(token);
  const tokenKey = `blacklist:${tokenHash}`;

  try {
    if (isRedisAvailable()) {
      try {
        const result = await get(tokenKey);
        if (result) return true;
      } catch (redisErr) {
        logger.warn('Redis check failed, checking memory fallback', {
          error: redisErr.message,
        });
      }
    }

    // Check memory blacklist
    const memEntry = memoryBlacklist.get(tokenHash);
    if (memEntry) {
      // memEntry for token hashes is stored as numeric expiry in ms
      const expiresAt = typeof memEntry === 'object' ? memEntry.expiresAt || null : memEntry;
      if (expiresAt && expiresAt > Date.now()) {
        return true;
      }
      // Expired or malformed, remove from memory
      memoryBlacklist.delete(tokenHash);
    }

    return false;
  } catch (err) {
    logger.error('Failed to check token blacklist', { error: err.message });
    // On error, assume token is valid to avoid locking out users
    return false;
  }
}

/**
 * Blacklist all tokens for a user (logout from all devices)
 * Stores user's "logout timestamp" - any token issued before this is invalid
 *
 * @param {number|string} userId - User ID
 * @param {number} ttlSeconds - How long to remember (should match refresh token lifetime)
 * @returns {Promise<boolean>}
 */
async function blacklistAllUserTokens(userId, ttlSeconds = 7 * 24 * 60 * 60) {
  const key = `user:logout:${userId}`;
  const timestamp = Math.floor(Date.now() / 1000);

  try {
    if (isRedisAvailable()) {
      try {
        await set(key, timestamp.toString(), ttlSeconds);
        return true;
      } catch (redisErr) {
        logger.warn('Redis user logout failed, using memory', { error: redisErr.message });
      }
    }

    // Memory fallback
    startCleanupInterval();
    // Store an object with the original logout timestamp (seconds) and expiry (ms)
    memoryBlacklist.set(key, {
      value: timestamp,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    return true;
  } catch (err) {
    logger.error('Failed to blacklist user tokens', { userId, error: err.message });
    return false;
  }
}

/**
 * Check if token was issued before user's global logout
 *
 * @param {number|string} userId - User ID
 * @param {number} tokenIssuedAt - Token's iat claim (Unix timestamp)
 * @returns {Promise<boolean>} - true if token should be rejected
 */
async function wasIssuedBeforeLogout(userId, tokenIssuedAt) {
  const key = `user:logout:${userId}`;

  try {
    let logoutTime = null;

    if (isRedisAvailable()) {
      try {
        const result = await get(key);
        if (result) {
          logoutTime = parseInt(result, 10);
        }
      } catch (redisErr) {
        logger.warn('Redis check failed', { error: redisErr.message });
      }
    }

    // Check memory if Redis didn't have it
    if (logoutTime === null) {
      const memEntry = memoryBlacklist.get(key);
      if (
        memEntry &&
        typeof memEntry === 'object' &&
        memEntry.expiresAt &&
        memEntry.expiresAt > Date.now()
      ) {
        logoutTime = memEntry.value;
      }
    }

    if (logoutTime && tokenIssuedAt < logoutTime) {
      return true;
    }

    return false;
  } catch (err) {
    logger.error('Failed to check user logout time', { userId, error: err.message });
    return false;
  }
}

/**
 * Simple hash function for tokens (to save storage space)
 * Uses first and last portions + length as fingerprint
 */
function hashToken(token) {
  if (!token || token.length < 20) return token;
  // Use crypto for proper hashing
  return crypto.createHash('sha256').update(token).digest('hex').substring(0, 32);
}

/**
 * Get blacklist stats (for monitoring)
 */
function getStats() {
  return {
    memorySize: memoryBlacklist.size,
    redisAvailable: isRedisAvailable(),
  };
}

module.exports = {
  blacklistToken,
  isBlacklisted,
  blacklistAllUserTokens,
  wasIssuedBeforeLogout,
  getStats,
};
