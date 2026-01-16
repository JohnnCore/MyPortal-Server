/**
 * Utility for generating unique issue keys
 * Uses sequential numbering with collision detection and fallback to UUID
 *
 * Note: if `transaction` is provided it MUST be a valid Sequelize
 * transaction object. The function relies on the transaction's
 * `LOCK.UPDATE` constant (when present) to request row-level locks;
 * callers must supply a real Sequelize transaction to ensure atomicity.
 */

const crypto = require('crypto');
const { ISSUE_KEY } = require('../config/constants');

/**
 * Generates a unique issue key for a project
 * Uses sequential numbering (PROJECT-1, PROJECT-2, etc.) with race condition protection
 *
 * @param {Object} project - The project instance with 'key' property
 * @param {Object} Issue - The Issue model for database queries
 * @param {Object} transaction - Optional Sequelize transaction
 * @returns {Promise<string>} - A unique issue key
 */
async function generateUniqueIssueKey(project, Issue, transaction = null) {
  // Build query options; if a transaction is supplied, request a
  // row-level lock to prevent concurrent generators from seeing the
  // same max value (SELECT ... FOR UPDATE). Callers MUST supply a
  // valid Sequelize transaction (preferably at REPEATABLE READ or
  // SERIALIZABLE isolation) when creating an issue to ensure atomicity.
  const queryOptions = transaction ? { transaction } : {};
  if (transaction) {
    // Use the dialect-specific lock value when available (Sequelize
    // exposes this as `transaction.LOCK.UPDATE`); otherwise fall back
    // to a generic boolean lock.
    queryOptions.lock =
      transaction.LOCK && transaction.LOCK.UPDATE ? transaction.LOCK.UPDATE : true;
  }

  for (let attempt = 0; attempt < ISSUE_KEY.MAX_GENERATION_ATTEMPTS; attempt++) {
    // Get the maximum issue number for this project
    // Read the latest issue key while holding a row-level lock (if
    // transaction was provided) to avoid concurrent generators from
    // producing duplicate candidate keys.
    const maxIssue = await Issue.findOne({
      where: { projectId: project.id },
      order: [['id', 'DESC']],
      attributes: ['key'],
      ...queryOptions,
    });

    let nextNumber = 1;

    if (maxIssue && maxIssue.key) {
      // Extract the number from the existing key (e.g., "PROJ-42" -> 42)
      const match = maxIssue.key.match(/-(\d+)$/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      } else {
        // Fallback: count all issues in project
        const count = await Issue.count({
          where: { projectId: project.id },
          ...queryOptions,
        });
        nextNumber = count + 1;
      }
    }

    const candidateKey = `${project.key}-${nextNumber}`;

    // Check if this key already exists (race condition protection)
    // Check existence under the same transaction/lock if provided.
    const existing = await Issue.findOne({
      where: { key: candidateKey },
      ...queryOptions,
    });

    if (!existing) {
      return candidateKey;
    }

    // Key collision - retry in next loop iteration
    // The loop restarts and recalculates `nextNumber` from the database,
    // so no explicit increment is performed here.
  }

  // Fallback: use UUID suffix if sequential numbering fails after max attempts
  const uniqueSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${project.key}-${uniqueSuffix}`;
}

module.exports = {
  generateUniqueIssueKey,
};
