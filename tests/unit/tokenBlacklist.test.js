/**
 * Unit Tests: Token Blacklist
 *
 * Tests for lib/tokenBlacklist.js
 */

const jwt = require('jsonwebtoken');

// Mock Redis client
jest.mock('../../config/redis', () => ({
  client: {
    isOpen: false,
    get: jest.fn(),
    set: jest.fn(),
  },
}));

const { blacklistToken, isBlacklisted, getStats } = require('../../lib/tokenBlacklist');

describe('Token Blacklist', () => {
  const JWT_SECRET = 'test-secret';

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
  });

  /**
   * Helper to create a test JWT
   */
  function createTestToken(payload, expiresIn = '1h') {
    return jwt.sign(payload, JWT_SECRET, { expiresIn });
  }

  describe('blacklistToken', () => {
    it('should return false for null token', async () => {
      const result = await blacklistToken(null);
      expect(result).toBe(false);
    });

    it('should return false for undefined token', async () => {
      const result = await blacklistToken(undefined);
      expect(result).toBe(false);
    });

    it('should return true for already expired token (no need to blacklist)', async () => {
      // Create a token that expired 1 hour ago
      const expiredToken = jwt.sign({ id: 1, username: 'test' }, JWT_SECRET, { expiresIn: '-1h' });

      const result = await blacklistToken(expiredToken);
      expect(result).toBe(true);
    });

    it('should blacklist valid token in memory when Redis unavailable', async () => {
      const token = createTestToken({ id: 1, username: 'test' });

      const result = await blacklistToken(token);

      expect(result).toBe(true);

      // Verify it's now blacklisted
      const isBlack = await isBlacklisted(token);
      expect(isBlack).toBe(true);
    });

    it('should return false for token without expiration', async () => {
      // Token without exp claim
      const tokenWithoutExp = jwt.sign({ id: 1, username: 'test' }, JWT_SECRET, {
        noTimestamp: true,
      });

      const result = await blacklistToken(tokenWithoutExp);
      // Should fail because no exp to determine TTL
      expect(result).toBe(false);
    });
  });

  describe('isBlacklisted', () => {
    it('should return false for null token', async () => {
      const result = await isBlacklisted(null);
      expect(result).toBe(false);
    });

    it('should return false for non-blacklisted token', async () => {
      const token = createTestToken({ id: 999, username: 'notblacklisted' });

      const result = await isBlacklisted(token);
      expect(result).toBe(false);
    });

    it('should return true for blacklisted token', async () => {
      const token = createTestToken({ id: 2, username: 'blacklisted' });

      // Blacklist it
      await blacklistToken(token);

      // Check it
      const result = await isBlacklisted(token);
      expect(result).toBe(true);
    });
  });

  describe('getStats', () => {
    it('should return stats object', () => {
      const stats = getStats();

      expect(stats).toHaveProperty('memorySize');
      expect(stats).toHaveProperty('redisAvailable');
      expect(typeof stats.memorySize).toBe('number');
      expect(typeof stats.redisAvailable).toBe('boolean');
    });
  });
});
