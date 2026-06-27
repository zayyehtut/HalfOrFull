import { create } from 'zustand';
import type { Category } from '../types';

interface CategoryState {
  categories: Category[];
  setCategories: (categories: Category[]) => void;
  addCategory: (category: Category) => void;
  removeCategory: (categoryId: string) => void;
  reset: () => void;
}

export const useCategoryStore = create<CategoryState>((set) => ({
  categories: [],

  setCategories: (categories) => set({ categories }),

  addCategory: (category) =>
    set((state) => ({
      categories: [...state.categories, category],
    })),

  removeCategory: (categoryId) =>
    set((state) => {
      const now = new Date().toISOString();
      return {
        categories: state.categories.map((c) =>
          c.id === categoryId
            ? { ...c, deleted_at: now, sync_status: 'pending' as const }
            : c
        ),
      };
    }),

  reset: () => set({ categories: [] }),
}));
