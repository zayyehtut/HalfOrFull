import { create } from 'zustand';

interface UIState {
  addSheetOpen: boolean;
  keyShareOpen: boolean;
  setAddSheetOpen: (open: boolean) => void;
  setKeyShareOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  addSheetOpen: false,
  keyShareOpen: false,
  setAddSheetOpen: (addSheetOpen) => set({ addSheetOpen }),
  setKeyShareOpen: (keyShareOpen) => set({ keyShareOpen }),
}));
