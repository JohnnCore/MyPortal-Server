/**
 * Pagination helper utilities
 * Provides consistent pagination across all list endpoints
 */

const { PAGINATION } = require('../config/constants');

/**
 * Parse pagination parameters from request query
 * Supports both limit/offset and page-based pagination
 *
 * @param {Object} query - Request query object
 * @returns {Object} - { limit, offset, page }
 */
function parsePaginationParams(query) {
  // Parse limit, offset and page explicitly so we can distinguish
  // between 'not provided' and default values.
  let limit = parseInt(query.limit, 10);
  if (!Number.isFinite(limit)) {
    limit = PAGINATION.DEFAULT_LIMIT;
  }

  let offset = parseInt(query.offset, 10);
  if (!Number.isFinite(offset)) {
    offset = 0;
  }

  // If page is not provided, keep it null so callers know it wasn't set.
  let page = null;
  if (Object.prototype.hasOwnProperty.call(query, 'page')) {
    const parsedPage = parseInt(query.page, 10);
    page = Number.isFinite(parsedPage) ? parsedPage : null;
  }

  // Enforce positive values
  limit = Math.max(1, limit);
  offset = Math.max(0, offset);

  // Enforce max limit
  limit = Math.min(limit, PAGINATION.MAX_LIMIT);

  // If page is provided (not null), calculate offset from page
  if (page !== null && page > 0) {
    offset = (page - 1) * limit;
  }

  return { limit, offset, page };
}

/**
 * Build pagination metadata for response
 *
 * @param {number} totalCount - Total number of records
 * @param {number} limit - Current limit
 * @param {number} offset - Current offset
 * @returns {Object} - Pagination metadata
 */
function buildPaginationMeta(totalCount, limit, offset) {
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.ceil(totalCount / limit);
  const hasNextPage = offset + limit < totalCount;
  const hasPrevPage = offset > 0;

  return {
    total_count: totalCount,
    limit,
    offset,
    current_page: currentPage,
    total_pages: totalPages,
    has_next_page: hasNextPage,
    has_prev_page: hasPrevPage,
  };
}

/**
 * Apply pagination to Sequelize query options
 *
 * @param {Object} query - Request query object
 * @returns {Object} - Sequelize-compatible { limit, offset }
 */
function getSequelizePagination(query) {
  const { limit, offset } = parsePaginationParams(query);
  return { limit, offset };
}

module.exports = {
  parsePaginationParams,
  buildPaginationMeta,
  getSequelizePagination,
  PAGINATION,
};
