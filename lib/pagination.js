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

  let sortBy = query.sortBy || null;
  let sortOrder = query.sortOrder || null;

  // Cursor for keyset pagination (opaque base64 JSON)
  let cursor = null;
  if (query.cursor) cursor = query.cursor;

  return { limit, offset, page, sortBy, sortOrder, cursor };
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

/**
 * Encode a cursor object (e.g., { createdAt, id }) into an opaque base64 string
 * @param {Object} obj
 */
function encodeCursor(obj) {
  try {
    const payload = JSON.stringify(obj);
    return Buffer.from(payload).toString('base64');
  } catch (e) {
    return null;
  }
}

/**
 * Decode a cursor base64 string into an object
 * @param {string} str
 */
function decodeCursor(str) {
  try {
    const json = Buffer.from(str, 'base64').toString('utf8');
    return JSON.parse(json);
  } catch (e) {
    return null;
  }
}

module.exports = {
  parsePaginationParams,
  buildPaginationMeta,
  getSequelizePagination,
  PAGINATION,
  encodeCursor,
  decodeCursor,
};
