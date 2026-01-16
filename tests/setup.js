/**
 * Jest Test Setup
 * Runs before all tests
 */

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-do-not-use-in-production';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-do-not-use-in-production';

// Ensure valid Redis URL for tests (uses in-memory fallback when unavailable)
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// Increase timeout for integration tests
jest.setTimeout(10000);

// Global test utilities
global.testUtils = {
  /**
   * Generate a random email for testing
   */
  randomEmail() {
    return `test-${Date.now()}-${Math.random().toString(36).substring(7)}@test.local`;
  },

  /**
   * Generate a random username for testing
   */
  randomUsername() {
    return `testuser_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  },

  /**
   * Wait for a specified time (for async operations)
   */
  wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  },
};

// Cleanup after all tests
afterAll(async () => {
  // Close any open handles (database connections, etc.)
  // This will be overridden in integration tests with proper cleanup
});
