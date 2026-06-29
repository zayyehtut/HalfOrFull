import { useCategoryStore } from './categoryStore';
import { useSyncStore } from './syncStore';
import { DbError } from '../db/queries';
import type { Category } from '../types';

const mockInsertCategory = jest.fn();
const mockSoftDeleteCategory = jest.fn();
const mockGetDatabase = jest.fn();

jest.mock('../db/database', () => ({
  getDatabase: () => mockGetDatabase(),
}));

jest.mock('../db/queries', () => {
  class DbError extends Error {
    type: string;
    cause?: unknown;
    constructor(type: string, message: string, cause?: unknown) {
      super(message);
      this.name = 'DbError';
      this.type = type;
      this.cause = cause;
    }
  }
  return {
    DbError,
    toDbError: (error: unknown): DbError => {
      if (error instanceof DbError) return error;
      const message = error instanceof Error ? error.message : 'An unexpected error occurred';
      return new DbError('database', message, error);
    },
    insertCategory: (...args: unknown[]) => mockInsertCategory(...args),
    softDeleteCategory: (...args: unknown[]) => mockSoftDeleteCategory(...args),
  };
});

describe('categoryStore', () => {
  beforeEach(() => {
    useCategoryStore.getState().reset();
    useSyncStore.getState().reset();
    jest.clearAllMocks();
    mockGetDatabase.mockReturnValue({});
  });

  it('adds a category and updates state', async () => {
    const inserted: Category = {
      id: 'cat-1',
      ledger_key: 'key-123',
      name: 'Coffee',
      icon: 'coffee',
      is_default: false,
      sort_order: 0,
      created_at: '2024-01-01T00:00:00.000Z',
      deleted_at: null,
      sync_status: 'pending',
    };
    mockInsertCategory.mockReturnValue(inserted);

    const result = await useCategoryStore.getState().addCategory({
      ledger_key: 'key-123',
      name: 'Coffee',
      icon: 'coffee',
    });

    expect(result).toEqual(inserted);
    expect(useCategoryStore.getState().categories).toEqual([inserted]);
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('removes a category and updates state', async () => {
    useCategoryStore.setState({
      categories: [
        {
          id: 'cat-1',
          ledger_key: 'key-123',
          name: 'Coffee',
          icon: 'coffee',
          is_default: false,
          sort_order: 0,
          created_at: '2024-01-01T00:00:00.000Z',
          deleted_at: null,
          sync_status: 'pending',
        },
      ],
    });
    mockSoftDeleteCategory.mockReturnValue('2024-01-02T00:00:00.000Z');

    await useCategoryStore.getState().removeCategory('cat-1');

    const category = useCategoryStore.getState().categories[0];
    expect(category?.deleted_at).toBe('2024-01-02T00:00:00.000Z');
    expect(category?.sync_status).toBe('pending');
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('sets error state when addCategory fails', async () => {
    mockInsertCategory.mockImplementation(() => {
      throw new Error('DB failure');
    });

    await expect(
      useCategoryStore.getState().addCategory({
        ledger_key: 'key-123',
        name: 'Coffee',
        icon: 'coffee',
      })
    ).rejects.toThrow('DB failure');

    expect(useCategoryStore.getState().error).not.toBeNull();
    expect(useCategoryStore.getState().error?.type).toBe('database');
  });

  it('clears error state', () => {
    useCategoryStore.setState({
      error: new DbError('database', 'oops'),
    });

    useCategoryStore.getState().clearError();

    expect(useCategoryStore.getState().error).toBeNull();
  });
});
