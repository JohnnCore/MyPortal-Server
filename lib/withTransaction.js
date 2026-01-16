/**
 * Transaction wrapper utility
 * Provides consistent transaction handling across all service methods
 *
 * Benefits:
 * - Guarantees rollback on any error
 * - Supports nested transactions (reuses existing transaction)
 * - Centralizes transaction logic in service layer
 */

const sequelize = require('../config/database');
const { logger } = require('./logger');

/**
 * Wraps an async function with transaction management
 * If a transaction is already provided, it will be reused (nested call)
 * Otherwise, a new transaction is created and managed
 *
 * @param {Function} fn - Async function to wrap. Receives transaction as first argument.
 * @param {Object} options - Optional existing transaction { transaction }
 * @returns {Promise<any>} - Result of fn
 *
 * @example
 * // In service layer:
 * async createIssue(data, tags, existingTransaction) {
 *   return withTransaction(async (t) => {
 *     const issue = await Issue.create(data, { transaction: t });
 *     await issue.setTags(tags, { transaction: t });
 *     return issue;
 *   }, { transaction: existingTransaction });
 * }
 */
async function withTransaction(fn, options = {}) {
  const existingTransaction = options.transaction;

  // If transaction already exists, reuse it (nested call)
  if (existingTransaction) {
    return fn(existingTransaction);
  }

  // Create new transaction
  const t = await sequelize.transaction();

  try {
    const result = await fn(t);
    await t.commit();
    return result;
  } catch (error) {
    // Always attempt rollback
    try {
      await t.rollback();
    } catch (rollbackError) {
      // Log but don't throw rollback errors - the original error is more important
      logger.error('Transaction rollback failed', {
        originalError: error.message,
        rollbackError: rollbackError.message,
      });
    }
    throw error;
  }
}

/**
 * Express middleware wrapper for transactional controller actions
 * Automatically manages transaction lifecycle and error handling
 *
 * @param {Function} handler - Controller function (req, res, transaction) => Promise
 * @returns {Function} Express middleware
 *
 * @example
 * // In controller:
 * exports.createIssue = withTransactionHandler(async (req, res, t) => {
 *   const issue = await issueService.createIssue(req.body, { transaction: t });
 *   return res.status(201).json({ status: 'success', data: issue });
 * });
 */
function withTransactionHandler(handler) {
  return async (req, res, next) => {
    const t = await sequelize.transaction();

    try {
      // Call handler with transaction
      await handler(req, res, t);

      // Only commit if response hasn't been sent with an error
      if (!res.headersSent || res.statusCode < 400) {
        await t.commit();
      } else {
        // Response was sent with error status, rollback
        await t.rollback();
      }
    } catch (error) {
      // Rollback on any error
      try {
        await t.rollback();
      } catch (rollbackError) {
        logger.error('Transaction rollback failed in handler', {
          originalError: error.message,
          rollbackError: rollbackError.message,
          path: req.path,
        });
      }

      // Only call next(error) if response hasn't been sent
      if (!res.headersSent) {
        next(error);
      } else {
        // Log error but don't call next() to avoid double-response
        logger.error('Error after response sent', {
          error: error.message,
          path: req.path,
        });
      }
    }
  };
}

module.exports = { withTransaction, withTransactionHandler };
