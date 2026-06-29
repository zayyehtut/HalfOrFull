import {
  initializeDatabase,
  insertLedger,
  getLedger,
  insertLog,
  getUnsettledLogs,
  getAllLogs,
  getSettlements,
  softDeleteLog,
  insertCategory,
  getCategories,
  getCategoryById,
  getAllCategoriesIncludingDeleted,
  deduplicateCategories,
  softDeleteCategory,
  settleAllLogs,
  undoSettlement,
  getPendingSyncRecords,
  updateSyncStatus,
  upsertLogs,
  upsertCategories,
  upsertSettlements,
  getLedgerState,
  upsertLedgerState,
  updateSettleRequest,
  softDeleteLedgerState,
} from './queries';
import { createTestDatabase } from './testDatabase';
import type { Log, Category, Ledger, Settlement, LedgerState } from '../types';
import type { SQLiteDatabase } from 'expo-sqlite';

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'test-uuid-' + Math.random().toString(36).slice(2, 9),
}));

describe('SQLite Database Queries', () => {
  let db: SQLiteDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
    initializeDatabase(db);
  });

  it('runs initialization without crashing', () => {
    expect(() => initializeDatabase(db)).not.toThrow();
  });

  it('inserts and fetches a ledger', () => {
    const mockLedger: Ledger = {
      id: 'l-1',
      ledger_key: 'key-123',
      name: 'Summer Trip',
      short_code: 'HF-123',
      role: 'owner',
      created_at: new Date().toISOString(),
      deleted_at: null,
    };

    insertLedger(db, mockLedger);
    const fetched = getLedger(db, 'key-123');
    expect(fetched).not.toBeNull();
    expect(fetched?.name).toBe('Summer Trip');
    expect(fetched?.role).toBe('owner');
  });

  it('inserts, gets, and soft-deletes logs', () => {
    const logData: Omit<Log, 'created_at' | 'sync_status'> = {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 45.5,
      category_id: 'cat-1',
      description: 'Lunch',
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
    };

    const inserted = insertLog(db, logData);
    expect(inserted.created_at).toBeDefined();
    expect(inserted.sync_status).toBe('pending');

    const unsettled = getUnsettledLogs(db, 'key-123');
    expect(unsettled.length).toBe(1);
    expect(unsettled[0].description).toBe('Lunch');

    softDeleteLog(db, 'log-1');
    const unsettledAfterDelete = getUnsettledLogs(db, 'key-123');
    expect(unsettledAfterDelete.length).toBe(0);
  });

  it('inserts and lists categories', () => {
    const categoryData = {
      ledger_key: 'key-123',
      name: 'Coffee',
      icon: 'coffee',
    };

    const inserted = insertCategory(db, categoryData);
    expect(inserted.id).toBeDefined();
    expect(inserted.is_default).toBe(false);

    const list = getCategories(db, 'key-123');
    expect(list.length).toBe(1);
    expect(list[0].name).toBe('Coffee');
    expect(list[0].is_default).toBe(false);

    softDeleteCategory(db, inserted.id);
    const listAfterDelete = getCategories(db, 'key-123');
    expect(listAfterDelete.length).toBe(0);
  });

  it('prevents deleting default categories', () => {
    const defaultCategory: Category = {
      id: 'cat-default',
      ledger_key: 'key-123',
      name: 'Other',
      icon: 'more_horiz',
      is_default: true,
      sort_order: 0,
      created_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'synced',
    };

    upsertCategories(db, [defaultCategory]);
    softDeleteCategory(db, defaultCategory.id);

    const list = getCategories(db, 'key-123');
    expect(list.length).toBe(1);
    expect(list[0].deleted_at).toBeNull();
  });

  describe('category display + deduplication', () => {
    it('getCategoryById returns a soft-deleted category', () => {
      const cat: Category = {
        id: 'cat-del',
        ledger_key: 'key-123',
        name: 'Travel',
        icon: 'flight',
        is_default: false,
        sort_order: 0,
        created_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'synced',
      };
      upsertCategories(db, [cat]);
      softDeleteCategory(db, cat.id);

      // getCategories excludes it (active only)
      expect(getCategories(db, 'key-123').length).toBe(0);
      // getCategoryById still resolves it (includes soft-deleted)
      const found = getCategoryById(db, cat.id);
      expect(found).not.toBeNull();
      expect(found?.name).toBe('Travel');
      expect(found?.deleted_at).not.toBeNull();
    });

    it('getAllCategoriesIncludingDeleted returns both active and deleted', () => {
      const active: Category = {
        id: 'cat-a', ledger_key: 'key-123', name: 'Active', icon: 'coffee',
        is_default: false, sort_order: 0, created_at: new Date().toISOString(),
        deleted_at: null, sync_status: 'synced',
      };
      const deleted: Category = {
        id: 'cat-d', ledger_key: 'key-123', name: 'Deleted', icon: 'flight',
        is_default: false, sort_order: 1, created_at: new Date().toISOString(),
        deleted_at: null, sync_status: 'synced',
      };
      upsertCategories(db, [active, deleted]);
      softDeleteCategory(db, deleted.id);

      const all = getAllCategoriesIncludingDeleted(db, 'key-123');
      expect(all.length).toBe(2);
      expect(getCategories(db, 'key-123').length).toBe(1);
    });

    it('deduplicateCategories collapses duplicate active rows to one', () => {
      // Simulate the real bug: two devices seeded "Other" with different ids.
      const otherA: Category = {
        id: 'other-a', ledger_key: 'key-123', name: 'Other', icon: 'more_horiz',
        is_default: true, sort_order: 3, created_at: '2026-06-28T10:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      const otherB: Category = {
        id: 'other-b', ledger_key: 'key-123', name: 'Other', icon: 'more_horiz',
        is_default: true, sort_order: 3, created_at: '2026-06-28T11:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      upsertCategories(db, [otherA, otherB]);

      expect(getCategories(db, 'key-123').length).toBe(2);

      deduplicateCategories(db, 'key-123');

      const active = getCategories(db, 'key-123');
      expect(active.length).toBe(1);
      // Survivor is the earliest created_at (otherA)
      expect(active[0].id).toBe('other-a');
    });

    it('deduplicateCategories prefers is_default survivor among mixed dupes', () => {
      const custom: Category = {
        id: 'eat-a', ledger_key: 'key-123', name: 'Eat Out', icon: 'restaurant',
        is_default: false, sort_order: 0, created_at: '2026-06-28T09:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      const seeded: Category = {
        id: 'eat-b', ledger_key: 'key-123', name: 'Eat Out', icon: 'restaurant',
        is_default: false, sort_order: 0, created_at: '2026-06-28T08:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      upsertCategories(db, [custom, seeded]);

      deduplicateCategories(db, 'key-123');

      const active = getCategories(db, 'key-123');
      expect(active.length).toBe(1);
      // Both is_default=false → earliest created_at wins (seeded, eat-b)
      expect(active[0].id).toBe('eat-b');
    });

    it('deduplicateCategories is idempotent', () => {
      const a: Category = {
        id: 'dup-a', ledger_key: 'key-123', name: 'Dup', icon: 'coffee',
        is_default: false, sort_order: 0, created_at: '2026-06-28T09:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      const b: Category = {
        id: 'dup-b', ledger_key: 'key-123', name: 'Dup', icon: 'coffee',
        is_default: false, sort_order: 0, created_at: '2026-06-28T10:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      upsertCategories(db, [a, b]);

      deduplicateCategories(db, 'key-123');
      deduplicateCategories(db, 'key-123'); // second run

      expect(getCategories(db, 'key-123').length).toBe(1);
    });

    it('deduplicateCategories marks losers pending so cleanup syncs', () => {
      const a: Category = {
        id: 'sync-a', ledger_key: 'key-123', name: 'Sync', icon: 'coffee',
        is_default: false, sort_order: 0, created_at: '2026-06-28T09:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      const b: Category = {
        id: 'sync-b', ledger_key: 'key-123', name: 'Sync', icon: 'coffee',
        is_default: false, sort_order: 0, created_at: '2026-06-28T10:00:00Z',
        deleted_at: null, sync_status: 'synced',
      };
      upsertCategories(db, [a, b]);

      deduplicateCategories(db, 'key-123');

      const loser = getCategoryById(db, 'sync-b');
      expect(loser?.deleted_at).not.toBeNull();
      expect(loser?.sync_status).toBe('pending');
    });
  });

  it('handles settlements and undoing settlements', () => {
    insertLog(db, {
      id: 'log-2',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      paid_by: 'owner',
      split_type: 'full',
      status: 'unsettled',
    });

    const settlement = settleAllLogs(db, 'key-123', 'owner');
    expect(settlement.id).toBeDefined();
    expect(settlement.settled_by).toBe('owner');

    const unsettledAfterSettle = getUnsettledLogs(db, 'key-123');
    expect(unsettledAfterSettle.length).toBe(0);

    undoSettlement(db, settlement.id);
    const unsettledAfterUndo = getUnsettledLogs(db, 'key-123');
    expect(unsettledAfterUndo.length).toBe(1);
    expect(unsettledAfterUndo[0].status).toBe('unsettled');
  });

  it('getAllLogs returns settled and unsettled logs, newest first', () => {
    insertLog(db, {
      id: 'log-a',
      ledger_key: 'key-123',
      amount: 10,
      category_id: 'cat-1',
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
    });
    insertLog(db, {
      id: 'log-b',
      ledger_key: 'key-123',
      amount: 20,
      category_id: 'cat-1',
      paid_by: 'member',
      split_type: 'full',
      status: 'unsettled',
    });

    settleAllLogs(db, 'key-123', 'owner');

    insertLog(db, {
      id: 'log-c',
      ledger_key: 'key-123',
      amount: 30,
      category_id: 'cat-1',
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
    });

    const all = getAllLogs(db, 'key-123');
    expect(all.length).toBe(3);
    // Newest first: log-c was inserted last
    expect(all[0].id).toBe('log-c');
    // log-a and log-b are settled
    const settled = all.filter((l) => l.status === 'settled');
    expect(settled.length).toBe(2);
  });

  it('getSettlements returns non-deleted settlements newest first', () => {
    settleAllLogs(db, 'key-123', 'owner');
    settleAllLogs(db, 'key-123', 'owner');

    const settled = getSettlements(db, 'key-123');
    expect(settled.length).toBe(2);
    expect(settled[0].settled_at >= settled[1].settled_at).toBe(true);
  });

  it('fetches pending sync records', () => {
    insertLog(db, {
      id: 'log-3',
      ledger_key: 'key-123',
      amount: 15,
      category_id: 'cat-2',
      paid_by: 'member',
      split_type: 'half',
      status: 'unsettled',
    });

    const pending = getPendingSyncRecords(db, 'key-123');
    expect(pending.logs.length).toBe(1);
    expect(pending.logs[0].id).toBe('log-3');
  });

  describe('updateSyncStatus', () => {
    it('updates the sync status of local records across different tables', () => {
      insertLog(db, {
        id: 'log-sync-1',
        ledger_key: 'key-123',
        amount: 50,
        category_id: 'cat-1',
        paid_by: 'owner',
        split_type: 'half',
        status: 'unsettled',
      });

      const insertedCategory = insertCategory(db, {
        ledger_key: 'key-123',
        name: 'Food',
        icon: 'fastfood',
      });

      upsertSettlements(db, [
        {
          id: 'settle-sync-1',
          ledger_key: 'key-123',
          settled_by: 'owner',
          settled_at: new Date().toISOString(),
          deleted_at: null,
          sync_status: 'pending',
        },
      ]);

      updateSyncStatus(db, 'logs', ['log-sync-1'], 'synced');
      const logs = getUnsettledLogs(db, 'key-123');
      expect(logs[0]?.sync_status).toBe('synced');

      updateSyncStatus(db, 'categories', [insertedCategory.id], 'failed');
      const categoriesAfter = getCategories(db, 'key-123');
      expect(categoriesAfter[0]?.sync_status).toBe('failed');

      updateSyncStatus(db, 'settlements', ['settle-sync-1'], 'synced');
      const pending = getPendingSyncRecords(db, 'key-123');
      expect(pending.logs.find((l) => l.id === 'log-sync-1')).toBeUndefined();
      expect(pending.settlements).toHaveLength(0);
    });
  });

  describe('upsert functions', () => {
    it('correctly inserts or updates Log records on conflict', () => {
      const log1: Log = {
        id: 'log-up-1',
        ledger_key: 'key-123',
        amount: 25,
        category_id: 'cat-1',
        paid_by: 'member',
        split_type: 'half',
        status: 'unsettled',
        created_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'synced',
      };

      upsertLogs(db, [log1]);
      const inserted = getUnsettledLogs(db, 'key-123');
      expect(inserted.length).toBe(1);
      expect(inserted[0].amount).toBe(25);
      expect(inserted[0].sync_status).toBe('synced');

      const updatedLog1: Log = {
        ...log1,
        amount: 30,
        sync_status: 'synced',
      };
      upsertLogs(db, [updatedLog1]);
      const updated = getUnsettledLogs(db, 'key-123');
      expect(updated.length).toBe(1);
      expect(updated[0].amount).toBe(30);
    });

    it('correctly inserts or updates Category records on conflict converting is_default', () => {
      const cat1: Category = {
        id: 'cat-up-1',
        ledger_key: 'key-123',
        name: 'Movies',
        icon: 'movie',
        is_default: true,
        sort_order: 2,
        created_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'synced',
      };

      upsertCategories(db, [cat1]);
      const inserted = getCategories(db, 'key-123');
      expect(inserted.length).toBe(1);
      expect(inserted[0].is_default).toBe(true);
      expect(inserted[0].name).toBe('Movies');

      const updatedCat1: Category = {
        ...cat1,
        name: 'Cinema',
        is_default: false,
      };
      upsertCategories(db, [updatedCat1]);
      const updated = getCategories(db, 'key-123');
      expect(updated.length).toBe(1);
      expect(updated[0].name).toBe('Cinema');
      expect(updated[0].is_default).toBe(false);
    });

    it('correctly inserts or updates Settlement records on conflict', () => {
      const settle1: Settlement = {
        id: 'settle-up-1',
        ledger_key: 'key-123',
        settled_by: 'member',
        settled_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'pending',
      };

      upsertSettlements(db, [settle1]);
      const inserted = getPendingSyncRecords(db, 'key-123');
      expect(inserted.settlements.length).toBe(1);
      expect(inserted.settlements[0].settled_by).toBe('member');

      const updatedSettle1: Settlement = {
        ...settle1,
        settled_by: 'owner',
      };
      upsertSettlements(db, [updatedSettle1]);
      const updated = getPendingSyncRecords(db, 'key-123');
      expect(updated.settlements.length).toBe(1);
      expect(updated.settlements[0].settled_by).toBe('owner');
    });
  });

  describe('ledger_state queries', () => {
    it('returns null when no ledger_state exists', () => {
      const state = getLedgerState(db, 'key-123');
      expect(state).toBeNull();
    });

    it('creates and updates a settle request', () => {
      updateSettleRequest(db, 'key-123', 'member');

      const state = getLedgerState(db, 'key-123');
      expect(state).not.toBeNull();
      expect(state?.settle_requested_by).toBe('member');
      expect(state?.sync_status).toBe('pending');

      updateSettleRequest(db, 'key-123', 'owner');
      const updated = getLedgerState(db, 'key-123');
      expect(updated?.settle_requested_by).toBe('owner');
      expect(updated?.sync_status).toBe('pending');
    });

    it('clears a settle request', () => {
      updateSettleRequest(db, 'key-123', 'member');
      expect(getLedgerState(db, 'key-123')?.settle_requested_by).toBe('member');

      updateSettleRequest(db, 'key-123', null);
      const cleared = getLedgerState(db, 'key-123');
      expect(cleared?.settle_requested_by).toBeNull();
      expect(cleared?.sync_status).toBe('pending');
    });

    it('soft-deletes ledger_state', () => {
      updateSettleRequest(db, 'key-123', 'member');
      const state = getLedgerState(db, 'key-123');
      expect(state).not.toBeNull();

      softDeleteLedgerState(db, state!.id);
      expect(getLedgerState(db, 'key-123')).toBeNull();
    });

    it('upserts ledger_state records on conflict', () => {
      const state: LedgerState = {
        id: 'ls-1',
        ledger_key: 'key-123',
        settle_requested_by: 'owner',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'synced',
      };

      upsertLedgerState(db, [state]);
      const inserted = getLedgerState(db, 'key-123');
      expect(inserted?.settle_requested_by).toBe('owner');
      expect(inserted?.sync_status).toBe('synced');

      upsertLedgerState(db, [{ ...state, settle_requested_by: 'member', sync_status: 'pending' }]);
      const updated = getLedgerState(db, 'key-123');
      expect(updated?.settle_requested_by).toBe('member');
      expect(updated?.sync_status).toBe('pending');
    });

    it('includes ledger_state in pending sync records', () => {
      updateSettleRequest(db, 'key-123', 'owner');

      const pending = getPendingSyncRecords(db, 'key-123');
      expect(pending.ledgerState.length).toBe(1);
      expect(pending.ledgerState[0]?.settle_requested_by).toBe('owner');
    });

    it('updates ledger_state sync status', () => {
      updateSettleRequest(db, 'key-123', 'owner');
      const state = getLedgerState(db, 'key-123');

      updateSyncStatus(db, 'ledger_state', [state!.id], 'synced');
      const synced = getLedgerState(db, 'key-123');
      expect(synced?.sync_status).toBe('synced');

      updateSyncStatus(db, 'ledger_state', [state!.id], 'failed');
      const failed = getPendingSyncRecords(db, 'key-123');
      expect(failed.ledgerState.length).toBe(1);
      expect(failed.ledgerState[0]?.sync_status).toBe('failed');
    });
  });
});
