import { create } from 'zustand';
import type { Category } from '../types';
import { getDatabase } from '../db/database';
import { DbError, insertCategory, softDeleteCategory } from '../db/queries';
import { useSyncStore } from './syncStore';

function toDbError(error: unknown): DbError {
  if (error instanceof DbError) {
    return error;
  }

  const message = error instanceof Error ? error.message : 'An unexpected error occurred';
  return new DbError('database', message, error);
}

interface CategoryState {
  categories: Category[];
  error: DbError | null;
  setCategories: (categories: Category[]) => void;
  addCategory: (category: Pick<Category, 'ledger_key' | 'name' | 'icon'>) => Promise<Category>;
  removeCategory: (categoryId: string) => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

export const useCategoryStore = create<CategoryState>((set, get) => ({
  categories: [],
  error: null,

  setCategories: (categories) => set({ categories }),

  addCategory: async (category) => {
    try {
      get().clearError();
      const db = getDatabase();
      const inserted = insertCategory(db, category);

      set((state) => ({
        categories: [...state.categories, inserted],
      }));

      const syncStore = useSyncStore.getState();
      syncStore.setPendingCount(syncStore.pendingCount + 1);

      return inserted;
    } catch (error) {
      const dbError = toDbError(error);
      set({ error: dbError });
      throw dbError;
    }
  },

  removeCategory: async (categoryId) => {
    try {
      get().clearError();
      const db = getDatabase();
      const deletedAt = softDeleteCategory(db, categoryId);

      set((state) => ({
        categories: state.categories.map((c) =>
          c.id === categoryId
            ? { ...c, deleted_at: deletedAt, sync_status: 'pending' as const }
            : c
        ),
      }));

      const syncStore = useSyncStore.getState();
      syncStore.setPendingCount(syncStore.pendingCount + 1);
    } catch (error) {
      const dbError = toDbError(error);
      set({ error: dbError });
      throw dbError;
    }
  },

  clearError: () => set({ error: null }),

  reset: () => set({ categories: [], error: null }),
}));
