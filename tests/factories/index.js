/**
 * Test Factories Index
 * Re-exports all factories for convenient imports
 */

const userFactory = require('./userFactory');
const projectFactory = require('./projectFactory');
const issueFactory = require('./issueFactory');

module.exports = {
  ...userFactory,
  ...projectFactory,
  ...issueFactory,
};
