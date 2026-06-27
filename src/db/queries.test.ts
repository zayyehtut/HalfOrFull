// Mock expo-crypto before anything else imports it
jest.mock('expo-crypto', () => ({
  randomUUID: () => 'test-uuid-' + Math.random().toString(36).slice(2, 9),
}));

import {
  initializeDatabase,
  insertLedger,
  getLedger,
  insertLog,
  getUnsettledLogs,
  softDeleteLog,
  insertCategory,
  getCategories,
  softDeleteCategory,
  settleAllLogs,
  undoSettlement,
  getPendingSyncRecords,
  updateSyncStatus,
  upsertLogs,
  upsertCategories,
  upsertSettlements,
} from './queries';
import type { Log, Category, Ledger, Role, Settlement } from '../types';

// Self-contained Mock SQLite Database for Testing Queries in Node
class MockSQLiteDatabase {
  tables: Record<string, any[]> = {
    ledgers: [],
    categories: [],
    logs: [],
    settlements: [],
  };

  runSync(sql: string, params: any[] = []): void {
    const trimmed = sql.trim().replace(/\s+/g, ' ');

    if (trimmed.includes('INSERT INTO ledgers')) {
      this.tables.ledgers.push({
        id: params[0],
        ledger_key: params[1],
        name: params[2],
        short_code: params[3],
        role: params[4],
        created_at: params[5],
        deleted_at: params[6] || null,
      });
    } else if (trimmed.includes('INSERT INTO categories')) {
      const id = params[0];
      let categoryData;
      if (params.length >= 9) {
        categoryData = {
          id: params[0],
          ledger_key: params[1],
          name: params[2],
          icon: params[3],
          is_default: params[4] === 1 || params[4] === true,
          sort_order: params[5],
          created_at: params[6],
          deleted_at: params[7] || null,
          sync_status: params[8],
        };
      } else {
        categoryData = {
          id: params[0],
          ledger_key: params[1],
          name: params[2],
          icon: params[3],
          is_default: false,
          sort_order: 0,
          created_at: params[4],
          deleted_at: null,
          sync_status: 'pending',
        };
      }
      const existingIdx = this.tables.categories.findIndex((r) => r.id === id);
      if (existingIdx > -1) {
        this.tables.categories[existingIdx] = categoryData;
      } else {
        this.tables.categories.push(categoryData);
      }
    } else if (trimmed.includes('INSERT INTO logs')) {
      const id = params[0];
      let logData;
      if (params.length >= 12) {
        logData = {
          id: params[0],
          ledger_key: params[1],
          amount: params[2],
          category_id: params[3],
          description: params[4] || null,
          paid_by: params[5],
          split_type: params[6],
          status: params[7] || 'unsettled',
          settlement_id: params[8] || null,
          created_at: params[9],
          deleted_at: params[10] || null,
          sync_status: params[11],
        };
      } else {
        logData = {
          id: params[0],
          ledger_key: params[1],
          amount: params[2],
          category_id: params[3],
          description: params[4] || null,
          paid_by: params[5],
          split_type: params[6],
          status: params[7] || 'unsettled',
          settlement_id: params[8] || null,
          created_at: params[9],
          deleted_at: params[10] || null,
          sync_status: 'pending',
        };
      }
      const existingIdx = this.tables.logs.findIndex((r) => r.id === id);
      if (existingIdx > -1) {
        this.tables.logs[existingIdx] = logData;
      } else {
        this.tables.logs.push(logData);
      }
    } else if (trimmed.includes('INSERT INTO settlements')) {
      const id = params[0];
      let settlementData;
      if (params.length >= 6) {
        settlementData = {
          id: params[0],
          ledger_key: params[1],
          settled_by: params[2],
          settled_at: params[3],
          deleted_at: params[4] || null,
          sync_status: params[5],
        };
      } else {
        settlementData = {
          id: params[0],
          ledger_key: params[1],
          settled_by: params[2],
          settled_at: params[3],
          deleted_at: null,
          sync_status: 'pending',
        };
      }
      const existingIdx = this.tables.settlements.findIndex((r) => r.id === id);
      if (existingIdx > -1) {
        this.tables.settlements[existingIdx] = settlementData;
      } else {
        this.tables.settlements.push(settlementData);
      }
    } else if (trimmed.includes('UPDATE logs SET deleted_at = ?')) {
      const deletedAt = params[0];
      const id = params[1];
      this.tables.logs.forEach((row) => {
        if (row.id === id) {
          row.deleted_at = deletedAt;
          row.sync_status = 'pending';
        }
      });
    } else if (trimmed.includes('UPDATE categories SET deleted_at = ?')) {
      const deletedAt = params[0];
      const id = params[1];
      this.tables.categories.forEach((row) => {
        if (row.id === id && !row.is_default) {
          row.deleted_at = deletedAt;
          row.sync_status = 'pending';
        }
      });
    } else if (trimmed.includes("UPDATE logs SET status = 'settled'")) {
      const settlementId = params[0];
      const ledgerKey = params[1];
      this.tables.logs.forEach((row) => {
        if (
          row.ledger_key === ledgerKey &&
          row.status === 'unsettled' &&
          row.deleted_at == null
        ) {
          row.status = 'settled';
          row.settlement_id = settlementId;
          row.sync_status = 'pending';
        }
      });
    } else if (trimmed.includes("UPDATE logs SET status = 'unsettled'")) {
      const settlementId = params[0];
      this.tables.logs.forEach((row) => {
        if (row.settlement_id === settlementId) {
          row.status = 'unsettled';
          row.settlement_id = null;
          row.sync_status = 'pending';
        }
      });
    } else if (trimmed.includes('UPDATE settlements SET deleted_at = ?')) {
      const deletedAt = params[0];
      const id = params[1];
      this.tables.settlements.forEach((row) => {
        if (row.id === id) {
          row.deleted_at = deletedAt;
          row.sync_status = 'pending';
        }
      });
    } else if (trimmed.includes('UPDATE logs SET sync_status = ?')) {
      const status = params[0];
      const id = params[1];
      this.tables.logs.forEach((row) => {
        if (row.id === id) {
          row.sync_status = status;
        }
      });
    } else if (trimmed.includes('UPDATE categories SET sync_status = ?')) {
      const status = params[0];
      const id = params[1];
      this.tables.categories.forEach((row) => {
        if (row.id === id) {
          row.sync_status = status;
        }
      });
    } else if (trimmed.includes('UPDATE settlements SET sync_status = ?')) {
      const status = params[0];
      const id = params[1];
      this.tables.settlements.forEach((row) => {
        if (row.id === id) {
          row.sync_status = status;
        }
      });
    }
  }

  getAllSync<T>(sql: string, params: any[] = []): T[] {
    const trimmed = sql.trim().replace(/\s+/g, ' ');
    if (trimmed.includes('FROM logs')) {
      const ledgerKey = params[0];
      let res = this.tables.logs.filter((row) => row.ledger_key === ledgerKey);
      if (trimmed.includes("status = 'unsettled'")) {
        res = res.filter((row) => row.status === 'unsettled');
      }
      if (trimmed.includes('deleted_at IS NULL')) {
        res = res.filter((row) => row.deleted_at == null);
      }
      if (trimmed.includes("sync_status = 'pending'")) {
        res = res.filter((row) => row.sync_status === 'pending');
      }
      return res as any as T[];
    } else if (trimmed.includes('FROM categories')) {
      const ledgerKey = params[0];
      let res = this.tables.categories.filter((row) => row.ledger_key === ledgerKey);
      if (trimmed.includes('deleted_at IS NULL')) {
        res = res.filter((row) => row.deleted_at == null);
      }
      if (trimmed.includes("sync_status = 'pending'")) {
        res = res.filter((row) => row.sync_status === 'pending');
      }
      if (trimmed.includes('ORDER BY sort_order')) {
        res.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      }
      return res as any as T[];
    } else if (trimmed.includes('FROM settlements')) {
      const ledgerKey = params[0];
      let res = this.tables.settlements.filter((row) => row.ledger_key === ledgerKey);
      if (trimmed.includes("sync_status = 'pending'")) {
        res = res.filter((row) => row.sync_status === 'pending');
      }
      return res as any as T[];
    }
    return [] as T[];
  }

  getFirstSync<T>(sql: string, params: any[] = []): T | null {
    if (sql.includes('FROM ledgers')) {
      const ledgerKey = params[0];
      const match = this.tables.ledgers.find(
        (row) => row.ledger_key === ledgerKey && row.deleted_at == null
      );
      return (match || null) as any as T;
    }
    return null;
  }

  withTransactionSync(callback: () => void): void {
    callback();
  }
}

describe('SQLite Database Queries', () => {
  let db: any;

  beforeEach(() => {
    db = new MockSQLiteDatabase();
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
    const logData = {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 45.5,
      category_id: 'cat-1',
      description: 'Lunch',
      paid_by: 'owner' as Role,
      split_type: 'half' as const,
      status: 'unsettled' as const,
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

    softDeleteCategory(db, inserted.id);
    const listAfterDelete = getCategories(db, 'key-123');
    expect(listAfterDelete.length).toBe(0);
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
    it('successfully updates the sync status of local records across different tables', () => {
      // Setup test data
      db.tables.logs.push({
        id: 'log-sync-1',
        ledger_key: 'key-123',
        amount: 50,
        category_id: 'cat-1',
        paid_by: 'owner',
        split_type: 'half',
        status: 'unsettled',
        created_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'pending',
      });
      db.tables.categories.push({
        id: 'cat-sync-1',
        ledger_key: 'key-123',
        name: 'Food',
        icon: 'fastfood',
        is_default: false,
        sort_order: 1,
        created_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'pending',
      });
      db.tables.settlements.push({
        id: 'settle-sync-1',
        ledger_key: 'key-123',
        settled_by: 'owner',
        settled_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'pending',
      });

      // Update log status to synced
      updateSyncStatus(db, 'logs', ['log-sync-1'], 'synced');
      expect(db.tables.logs.find((l: any) => l.id === 'log-sync-1').sync_status).toBe('synced');

      // Update category status to failed
      updateSyncStatus(db, 'categories', ['cat-sync-1'], 'failed');
      expect(db.tables.categories.find((c: any) => c.id === 'cat-sync-1').sync_status).toBe('failed');

      // Update settlement status to synced
      updateSyncStatus(db, 'settlements', ['settle-sync-1'], 'synced');
      expect(db.tables.settlements.find((s: any) => s.id === 'settle-sync-1').sync_status).toBe('synced');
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

      // Insert new log via upsert
      upsertLogs(db, [log1]);
      expect(db.tables.logs.length).toBe(1);
      expect(db.tables.logs[0].amount).toBe(25);
      expect(db.tables.logs[0].sync_status).toBe('synced');

      // Update existing log via upsert (conflict)
      const updatedLog1: Log = {
        ...log1,
        amount: 30,
        sync_status: 'synced',
      };
      upsertLogs(db, [updatedLog1]);
      expect(db.tables.logs.length).toBe(1);
      expect(db.tables.logs[0].amount).toBe(30);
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

      // Insert new category via upsert
      upsertCategories(db, [cat1]);
      expect(db.tables.categories.length).toBe(1);
      expect(db.tables.categories[0].is_default).toBe(true);
      expect(db.tables.categories[0].name).toBe('Movies');

      // Update existing category via upsert
      const updatedCat1: Category = {
        ...cat1,
        name: 'Cinema',
        is_default: false,
      };
      upsertCategories(db, [updatedCat1]);
      expect(db.tables.categories.length).toBe(1);
      expect(db.tables.categories[0].name).toBe('Cinema');
      expect(db.tables.categories[0].is_default).toBe(false);
    });

    it('correctly inserts or updates Settlement records on conflict', () => {
      const settle1: Settlement = {
        id: 'settle-up-1',
        ledger_key: 'key-123',
        settled_by: 'member',
        settled_at: new Date().toISOString(),
        deleted_at: null,
        sync_status: 'synced',
      };

      // Insert new settlement via upsert
      upsertSettlements(db, [settle1]);
      expect(db.tables.settlements.length).toBe(1);
      expect(db.tables.settlements[0].settled_by).toBe('member');

      // Update existing settlement via upsert
      const updatedSettle1: Settlement = {
        ...settle1,
        settled_by: 'owner',
      };
      upsertSettlements(db, [updatedSettle1]);
      expect(db.tables.settlements.length).toBe(1);
      expect(db.tables.settlements[0].settled_by).toBe('owner');
    });
  });
});
