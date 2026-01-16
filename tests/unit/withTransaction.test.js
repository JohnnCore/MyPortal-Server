/**
 * Unit Tests: Transaction Wrapper
 *
 * Tests for lib/withTransaction.js
 */

// Mock sequelize
const mockTransaction = {
  commit: jest.fn(),
  rollback: jest.fn(),
};

jest.mock('../../config/database', () => ({
  transaction: jest.fn(() => Promise.resolve(mockTransaction)),
}));

const { withTransaction } = require('../../lib/withTransaction');

describe('Transaction Wrapper', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTransaction.commit.mockResolvedValue(undefined);
    mockTransaction.rollback.mockResolvedValue(undefined);
  });

  describe('withTransaction', () => {
    it('should commit transaction on success', async () => {
      const result = await withTransaction(async (t) => {
        expect(t).toBe(mockTransaction);
        return { success: true };
      });

      expect(result).toEqual({ success: true });
      expect(mockTransaction.commit).toHaveBeenCalledTimes(1);
      expect(mockTransaction.rollback).not.toHaveBeenCalled();
    });

    it('should rollback transaction on error', async () => {
      const testError = new Error('Test error');

      await expect(
        withTransaction(async () => {
          throw testError;
        })
      ).rejects.toThrow('Test error');

      expect(mockTransaction.rollback).toHaveBeenCalledTimes(1);
      expect(mockTransaction.commit).not.toHaveBeenCalled();
    });

    it('should reuse existing transaction when provided', async () => {
      const existingTransaction = { commit: jest.fn(), rollback: jest.fn() };

      const result = await withTransaction(
        async (t) => {
          expect(t).toBe(existingTransaction);
          return { nested: true };
        },
        { transaction: existingTransaction }
      );

      expect(result).toEqual({ nested: true });
      // Should NOT commit/rollback - caller manages the transaction
      expect(existingTransaction.commit).not.toHaveBeenCalled();
      expect(existingTransaction.rollback).not.toHaveBeenCalled();
    });

    it('should handle async operations correctly', async () => {
      const operations = [];

      const result = await withTransaction(async () => {
        operations.push('start');
        await new Promise((resolve) => setTimeout(resolve, 10));
        operations.push('middle');
        await new Promise((resolve) => setTimeout(resolve, 10));
        operations.push('end');
        return operations;
      });

      expect(result).toEqual(['start', 'middle', 'end']);
      expect(mockTransaction.commit).toHaveBeenCalledTimes(1);
    });

    it('should still throw original error even if rollback fails', async () => {
      const originalError = new Error('Original error');
      mockTransaction.rollback.mockRejectedValue(new Error('Rollback failed'));

      await expect(
        withTransaction(async () => {
          throw originalError;
        })
      ).rejects.toThrow('Original error');

      expect(mockTransaction.rollback).toHaveBeenCalledTimes(1);
    });
  });
});
