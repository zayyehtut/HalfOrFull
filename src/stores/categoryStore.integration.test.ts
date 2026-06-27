import type { SQLiteDatabase } from 'expo-sqlite';
import { createTestDatabase } from '../db/testDatabase';
import { initializeDatabase, insertLedger, getCategories } from '../db/queries';
import { setDatabase } from '../db/database';
import { useCategoryStore } from './categoryStore';
import { useSyncStore } from './syncStore';
import type { Ledger } from '../types';

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'test-uuid-' + Math.random().toString(36).slice(2, 9),
}));

describe('categoryStore actions with real SQLite', () => {
  let db: SQLiteDatabase;

  const ledger: Ledger = {
    id: 'ledger-1',
    ledger_key: 'ledger-key-1',
    name: 'Test Ledger',
    short_code: 'HF-001',
    role: 'owner',
    created_at: '2024-01-01T00:00:00.000Z',
    deleted_at: null,
  };

  beforeEach(async () => {
    db = await createTestDatabase();
    initializeDatabase(db);
    insertLedger(db, ledger);
    setDatabase(db);

    useCategoryStore.getState().reset();
    useSyncStore.getState().reset();
  });

  it('addCategory inserts into SQLite and updates state', async () => {
    const inserted = await useCategoryStore
      .getState()
      .addCategory({ ledger_key: ledger.ledger_key, name: 'Coffee', icon: 'coffee' });

    const state = useCategoryStore.getState();
    expect(state.categories).toHaveLength(1);
    expect(state.categories[0].id).toBe(inserted.id);
    expect(state.categories[0].name).toBe('Coffee');
    expect(state.categories[0].is_default).toBe(false);

    expect(useSyncStore.getState().pendingCount).toBe(1);

    const fromDb = getCategories(db, ledger.ledger_key);
    expect(fromDb).toHaveLength(1);
    expect(fromDb[0].name).toBe('Coffee');
    expect(fromDb[0].icon).toBe('coffee');
  });

  it('removeCategory soft-deletes in SQLite and updates state', async () => {
    const inserted = await useCategoryStore
      .getState()
      .addCategory({ ledger_key: ledger.ledger_key, name: 'Temp', icon: 'delete' });

    await useCategoryStore.getState().removeCategory(inserted.id);

    const state = useCategoryStore.getState();
    expect(state.categories[0].deleted_at).toBeTruthy();
    expect(state.categories[0].sync_status).toBe('pending');

    expect(useSyncStore.getState().pendingCount).toBe(2);

    const fromDb = getCategories(db, ledger.ledger_key);
    expect(fromDb).toHaveLength(0);
  });
});
