/**
 * User Factory
 * Creates test user data and instances
 */

// Default test password that passes validation
const DEFAULT_PASSWORD = 'Test@Password123!';

/**
 * Generate random test user data
 * @param {Object} overrides - Override default values
 * @returns {Object} User data
 */
function buildUserData(overrides = {}) {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(7);

  return {
    username: `testuser_${timestamp}_${random}`,
    email: `test_${timestamp}_${random}@test.local`,
    password: DEFAULT_PASSWORD,
    ...overrides,
  };
}

/**
 * Create a user in the database
 * @param {Object} models - Sequelize models
 * @param {Object} overrides - Override default values
 * @returns {Promise<Object>} Created user
 */
async function createUser(models, overrides = {}) {
  const userData = buildUserData(overrides);
  return models.User.create(userData);
}

/**
 * Create multiple users
 * @param {Object} models - Sequelize models
 * @param {number} count - Number of users to create
 * @param {Object} baseOverrides - Base overrides for all users
 * @returns {Promise<Array>} Array of created users
 */
async function createUsers(models, count, baseOverrides = {}) {
  const users = [];
  for (let i = 0; i < count; i++) {
    const user = await createUser(models, baseOverrides);
    users.push(user);
  }
  return users;
}

/**
 * Create a user with known credentials for login tests
 * @param {Object} models - Sequelize models
 * @param {Object} credentials - Email and password
 * @returns {Promise<Object>} Created user with credentials
 */
async function createUserWithCredentials(models, credentials = {}) {
  const email = credentials.email || `login_${Date.now()}@test.local`;
  const password = credentials.password || DEFAULT_PASSWORD;

  const user = await createUser(models, { email, password });

  return {
    user,
    credentials: { email, password },
  };
}

module.exports = {
  buildUserData,
  createUser,
  createUsers,
  createUserWithCredentials,
  DEFAULT_PASSWORD,
};
