/**
 * Unit Tests: Pagination Library
 *
 * Tests for lib/pagination.js
 */

const {
  parsePaginationParams,
  buildPaginationMeta,
  getSequelizePagination,
} = require('../../lib/pagination');

describe('Pagination Library', () => {
  describe('parsePaginationParams', () => {
    it('should return default values when no params provided', () => {
      const result = parsePaginationParams({});

      expect(result.limit).toBe(50); // DEFAULT_LIMIT from constants
      expect(result.offset).toBe(0);
      expect(result.page).toBeNull();
    });

    it('should parse limit and offset from query', () => {
      const result = parsePaginationParams({ limit: '20', offset: '40' });

      expect(result.limit).toBe(20);
      expect(result.offset).toBe(40);
    });

    it('should enforce maximum limit to prevent DoS', () => {
      const result = parsePaginationParams({ limit: '1000' });

      expect(result.limit).toBe(100); // MAX_LIMIT from constants
    });

    it('should calculate offset from page number', () => {
      const result = parsePaginationParams({ page: '3', limit: '10' });

      expect(result.limit).toBe(10);
      expect(result.offset).toBe(20); // (3-1) * 10
      expect(result.page).toBe(3);
    });

    it('should handle invalid input gracefully', () => {
      const result = parsePaginationParams({
        limit: 'invalid',
        offset: 'also-invalid',
      });

      expect(result.limit).toBe(50); // Falls back to default
      expect(result.offset).toBe(0);
    });

    it('should handle negative values by converting to minimum valid values', () => {
      const result = parsePaginationParams({
        limit: '-10',
        offset: '-5',
      });

      // Negative values are sanitized to minimum valid values
      expect(result.limit).toBe(1); // Min limit is 1
      expect(result.offset).toBe(0); // Min offset is 0
    });
  });

  describe('buildPaginationMeta', () => {
    it('should build correct pagination metadata', () => {
      const result = buildPaginationMeta(100, 10, 20);

      expect(result).toEqual({
        total_count: 100,
        limit: 10,
        offset: 20,
        current_page: 3,
        total_pages: 10,
        has_next_page: true,
        has_prev_page: true,
      });
    });

    it('should handle first page correctly', () => {
      const result = buildPaginationMeta(100, 10, 0);

      expect(result.current_page).toBe(1);
      expect(result.has_prev_page).toBe(false);
      expect(result.has_next_page).toBe(true);
    });

    it('should handle last page correctly', () => {
      const result = buildPaginationMeta(100, 10, 90);

      expect(result.current_page).toBe(10);
      expect(result.has_prev_page).toBe(true);
      expect(result.has_next_page).toBe(false);
    });

    it('should handle empty results', () => {
      const result = buildPaginationMeta(0, 10, 0);

      expect(result.total_count).toBe(0);
      expect(result.total_pages).toBe(0);
      expect(result.has_next_page).toBe(false);
      expect(result.has_prev_page).toBe(false);
    });

    it('should handle single page of results', () => {
      const result = buildPaginationMeta(5, 10, 0);

      expect(result.total_pages).toBe(1);
      expect(result.has_next_page).toBe(false);
      expect(result.has_prev_page).toBe(false);
    });
  });

  describe('getSequelizePagination', () => {
    it('should return Sequelize-compatible pagination options', () => {
      const result = getSequelizePagination({ limit: '25', offset: '50' });

      expect(result).toEqual({
        limit: 25,
        offset: 50,
      });
    });
  });
});
