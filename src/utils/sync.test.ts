import { SupabaseSyncService, LocalOnlySyncService, syncAll } from './sync';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Log, Category, Settlement, LedgerState } from '../types';
import {
  updateSyncStatus,
  upsertLogs,
  upsertCategories,
  upsertSettlements,
  upsertLedgerState,
  softDeleteLog,
  softDeleteCategory,
  softDeleteSettlement,
  softDeleteLedgerState,
  getPendingSyncRecords,
  getUnsettledLogs,
  getCategories,
  getLedgerState,
} from '../db/queries';

// Mock DB queries
jest.mock('../db/queries', () => ({
  updateSyncStatus: jest.fn(),
  upsertLogs: jest.fn(),
  upsertCategories: jest.fn(),
  upsertSettlements: jest.fn(),
  upsertLedgerState: jest.fn(),
  softDeleteLog: jest.fn(),
  softDeleteCategory: jest.fn(),
  softDeleteSettlement: jest.fn(),
  softDeleteLedgerState: jest.fn(),
  getPendingSyncRecords: jest.fn().mockReturnValue({ logs: [], categories: [], settlements: [], ledgerState: [] }),
  getUnsettledLogs: jest.fn().mockReturnValue([]),
  getCategories: jest.fn().mockReturnValue([]),
  getLedgerState: jest.fn().mockReturnValue(null),
  deduplicateCategories: jest.fn(),
}));

// Mock Supabase helper
const mockClientUpsert = jest.fn().mockResolvedValue({ error: null });
const mockClientSelect = jest.fn().mockImplementation(() => ({
  eq: jest.fn().mockResolvedValue({ data: [], error: null }),
}));

jest.mock('./supabase', () => ({
  getSupabaseClient: jest.fn().mockImplementation(() => ({
    from: jest.fn().mockImplementation(() => ({
      upsert: mockClientUpsert,
      select: mockClientSelect,
    })),
  })),
}));

describe('LocalOnlySyncService', () => {
  let service: LocalOnlySyncService;

  beforeEach(() => {
    service = new LocalOnlySyncService();
  });

  it('push resolves successfully immediately', async () => {
    const res = await service.push('key-123', { logs: [], categories: [], settlements: [], ledgerState: [] });
    expect(res.success).toBe(true);
    expect(res.syncedCount).toBe(0);
  });

  it('pull resolves successfully immediately', async () => {
    const res = await service.pull('key-123');
    expect(res.success).toBe(true);
    expect(res.syncedCount).toBe(0);
  });

  it('subscribe returns a no-op unsubscribe function', () => {
    const unsub = service.subscribe('key-123', jest.fn());
    expect(typeof unsub).toBe('function');
    expect(() => unsub()).not.toThrow();
  });
});

describe('SupabaseSyncService', () => {
  let mockDb: jest.Mocked<SQLiteDatabase>;
  let mockSupabase: any;
  let service: SupabaseSyncService;

  const mockLogs: Log[] = [
    {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 10,
      category_id: 'cat-1',
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      created_at: '2026-06-25T12:00:00Z',
      sync_status: 'pending',
    },
  ];

  const mockCategories: Category[] = [
    {
      id: 'cat-1',
      ledger_key: 'key-123',
      name: 'Food',
      icon: 'food',
      is_default: false,
      sort_order: 0,
      created_at: '2026-06-25T12:00:00Z',
      sync_status: 'pending',
    },
  ];

  const mockSettlements: Settlement[] = [
    {
      id: 'settle-1',
      ledger_key: 'key-123',
      settled_by: 'owner',
      settled_at: '2026-06-25T12:00:00Z',
      sync_status: 'pending',
    },
  ];

  const mockLedgerState: LedgerState[] = [
    {
      id: 'ls-1',
      ledger_key: 'key-123',
      settle_requested_by: 'member',
      created_at: '2026-06-25T12:00:00Z',
      updated_at: '2026-06-25T12:00:00Z',
      sync_status: 'pending',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();

    mockDb = {} as any; // We only mock db queries

    mockSupabase = {
      from: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      upsert: jest.fn(),
      channel: jest.fn().mockReturnThis(),
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn().mockReturnThis(),
      removeChannel: jest.fn().mockResolvedValue(null),
    };

    service = new SupabaseSyncService(mockDb, mockSupabase as unknown as SupabaseClient);
  });

  describe('push', () => {
    it('pushes categories, settlements, logs, and ledger state to Supabase and marks them synced locally', async () => {
      mockSupabase.upsert.mockResolvedValue({ error: null });

      const res = await service.push('key-123', {
        logs: mockLogs,
        categories: mockCategories,
        settlements: mockSettlements,
        ledgerState: mockLedgerState,
      });

      expect(res.success).toBe(true);
      expect(res.syncedCount).toBe(4);
      expect(res.errors).toEqual([]);

      // Verify correct push order: categories, then settlements, then logs, then ledger_state
      expect(mockSupabase.from).toHaveBeenNthCalledWith(1, 'categories');
      expect(mockSupabase.from).toHaveBeenNthCalledWith(2, 'settlements');
      expect(mockSupabase.from).toHaveBeenNthCalledWith(3, 'logs');
      expect(mockSupabase.from).toHaveBeenNthCalledWith(4, 'ledger_state');

      // Verify local status updates
      expect(updateSyncStatus).toHaveBeenCalledWith(mockDb, 'categories', ['cat-1'], 'synced');
      expect(updateSyncStatus).toHaveBeenCalledWith(mockDb, 'settlements', ['settle-1'], 'synced');
      expect(updateSyncStatus).toHaveBeenCalledWith(mockDb, 'logs', ['log-1'], 'synced');
      expect(updateSyncStatus).toHaveBeenCalledWith(mockDb, 'ledger_state', ['ls-1'], 'synced');
    });

    it('retries on failure and marks failed locally on persistent error', async () => {
      // Mock failure for categories
      mockSupabase.upsert.mockResolvedValue({ error: { message: 'Database error' } });

      const res = await service.push('key-123', {
        logs: [],
        categories: mockCategories,
        settlements: [],
        ledgerState: [],
      });

      expect(res.success).toBe(false);
      expect(res.syncedCount).toBe(0);
      expect(res.errors.length).toBe(1);
      expect(res.errors[0]).toContain('Database error');

      // Verify that it tried 3 times (due to 3 attempts retry loop)
      expect(mockSupabase.upsert).toHaveBeenCalledTimes(3);

      // Verify local status update to failed
      expect(updateSyncStatus).toHaveBeenCalledWith(mockDb, 'categories', ['cat-1'], 'failed');
    });

    it('recovers on retry if subsequent attempt succeeds', async () => {
      // Fail first attempt, succeed second attempt
      mockSupabase.upsert
        .mockResolvedValueOnce({ error: { message: 'Transient error' } })
        .mockResolvedValueOnce({ error: null });

      const res = await service.push('key-123', {
        logs: [],
        categories: mockCategories,
        settlements: [],
        ledgerState: [],
      });

      expect(res.success).toBe(true);
      expect(res.syncedCount).toBe(1);
      expect(mockSupabase.upsert).toHaveBeenCalledTimes(2);
      expect(updateSyncStatus).toHaveBeenCalledWith(mockDb, 'categories', ['cat-1'], 'synced');
    });
  });

  describe('pull', () => {
    it('fetches remote records for all tables and upserts them locally', async () => {
      mockSupabase.select.mockImplementation(() => {
        return {
          eq: jest.fn().mockImplementation((col, val) => {
            if (mockSupabase.from.mock.calls[mockSupabase.from.mock.calls.length - 1][0] === 'categories') {
              return Promise.resolve({ data: mockCategories, error: null });
            }
            if (mockSupabase.from.mock.calls[mockSupabase.from.mock.calls.length - 1][0] === 'settlements') {
              return Promise.resolve({ data: mockSettlements, error: null });
            }
            if (mockSupabase.from.mock.calls[mockSupabase.from.mock.calls.length - 1][0] === 'logs') {
              return Promise.resolve({ data: mockLogs, error: null });
            }
            if (mockSupabase.from.mock.calls[mockSupabase.from.mock.calls.length - 1][0] === 'ledger_state') {
              return Promise.resolve({ data: mockLedgerState, error: null });
            }
            return Promise.resolve({ data: [], error: null });
          }),
        };
      });

      const res = await service.pull('key-123');

      expect(res.success).toBe(true);
      expect(res.syncedCount).toBe(4);

      // Verify local upserts were called with marked 'synced' status
      expect(upsertCategories).toHaveBeenCalledWith(mockDb, [
        { ...mockCategories[0], sync_status: 'synced' },
      ]);
      expect(upsertSettlements).toHaveBeenCalledWith(mockDb, [
        { ...mockSettlements[0], sync_status: 'synced' },
      ]);
      expect(upsertLogs).toHaveBeenCalledWith(mockDb, [
        { ...mockLogs[0], sync_status: 'synced' },
      ]);
      expect(upsertLedgerState).toHaveBeenCalledWith(mockDb, [
        { ...mockLedgerState[0], sync_status: 'synced' },
      ]);
    });

    it('returns error if pulling any table fails', async () => {
      // Categories fail
      mockSupabase.select.mockImplementation(() => {
        return {
          eq: jest.fn().mockResolvedValue({ data: null, error: { message: 'Pull error' } }),
        };
      });

      const res = await service.pull('key-123');

      expect(res.success).toBe(false);
      expect(res.syncedCount).toBe(0);
      expect(res.errors[0]).toContain('Pull error');
    });
  });

  describe('subscribe', () => {
    it('subscribes to postgres changes and calls local upsert and onUpdate on insert/update events', () => {
      const onUpdateMock = jest.fn();
      let eventCallbackCategories: Function = () => {};
      let eventCallbackSettlements: Function = () => {};
      let eventCallbackLogs: Function = () => {};
      let eventCallbackLedgerState: Function = () => {};

      mockSupabase.on.mockImplementation((type: string, config: any, cb: Function) => {
        if (config.table === 'categories') {
          eventCallbackCategories = cb;
        } else if (config.table === 'settlements') {
          eventCallbackSettlements = cb;
        } else if (config.table === 'logs') {
          eventCallbackLogs = cb;
        } else if (config.table === 'ledger_state') {
          eventCallbackLedgerState = cb;
        }
        return mockSupabase;
      });

      const unsubscribe = service.subscribe('key-123', onUpdateMock);

      expect(mockSupabase.channel).toHaveBeenCalledWith('realtime:ledger:key-123');
      expect(mockSupabase.on).toHaveBeenCalledTimes(4);
      expect(mockSupabase.subscribe).toHaveBeenCalled();

      // Trigger realtime INSERT event for categories
      eventCallbackCategories({
        eventType: 'INSERT',
        new: mockCategories[0],
      });
      expect(upsertCategories).toHaveBeenCalledWith(mockDb, [
        { ...mockCategories[0], sync_status: 'synced' },
      ]);
      expect(onUpdateMock).toHaveBeenCalledTimes(1);

      // Trigger realtime UPDATE event for logs
      eventCallbackLogs({
        eventType: 'UPDATE',
        new: mockLogs[0],
      });
      expect(upsertLogs).toHaveBeenCalledWith(mockDb, [
        { ...mockLogs[0], sync_status: 'synced' },
      ]);
      expect(onUpdateMock).toHaveBeenCalledTimes(2);

      // Trigger realtime INSERT event for settlements
      eventCallbackSettlements({
        eventType: 'INSERT',
        new: mockSettlements[0],
      });
      expect(upsertSettlements).toHaveBeenCalledWith(mockDb, [
        { ...mockSettlements[0], sync_status: 'synced' },
      ]);
      expect(onUpdateMock).toHaveBeenCalledTimes(3);

      // Trigger realtime INSERT event for ledger_state
      eventCallbackLedgerState({
        eventType: 'INSERT',
        new: mockLedgerState[0],
      });
      expect(upsertLedgerState).toHaveBeenCalledWith(mockDb, [
        { ...mockLedgerState[0], sync_status: 'synced' },
      ]);
      expect(getLedgerState).toHaveBeenCalledWith(mockDb, 'key-123');
      expect(onUpdateMock).toHaveBeenCalledTimes(4);

      // Call unsubscribe and verify channel removal
      unsubscribe();
      expect(mockSupabase.removeChannel).toHaveBeenCalled();
    });

    it('soft-deletes local rows and reloads stores on realtime DELETE events', () => {
      const onUpdateMock = jest.fn();
      let eventCallbackCategories: Function = () => {};
      let eventCallbackSettlements: Function = () => {};
      let eventCallbackLogs: Function = () => {};
      let eventCallbackLedgerState: Function = () => {};

      mockSupabase.on.mockImplementation((type: string, config: any, cb: Function) => {
        if (config.table === 'categories') {
          eventCallbackCategories = cb;
        } else if (config.table === 'settlements') {
          eventCallbackSettlements = cb;
        } else if (config.table === 'logs') {
          eventCallbackLogs = cb;
        } else if (config.table === 'ledger_state') {
          eventCallbackLedgerState = cb;
        }
        return mockSupabase;
      });

      service.subscribe('key-123', onUpdateMock);

      // Trigger realtime DELETE event for logs
      eventCallbackLogs({
        eventType: 'DELETE',
        old: mockLogs[0],
      });
      expect(softDeleteLog).toHaveBeenCalledWith(mockDb, 'log-1');
      expect(getUnsettledLogs).toHaveBeenCalledWith(mockDb, 'key-123');
      expect(onUpdateMock).toHaveBeenCalledTimes(1);

      // Trigger realtime DELETE event for categories
      eventCallbackCategories({
        eventType: 'DELETE',
        old: mockCategories[0],
      });
      expect(softDeleteCategory).toHaveBeenCalledWith(mockDb, 'cat-1');
      expect(getCategories).toHaveBeenCalledWith(mockDb, 'key-123');
      expect(onUpdateMock).toHaveBeenCalledTimes(2);

      // Trigger realtime DELETE event for settlements
      eventCallbackSettlements({
        eventType: 'DELETE',
        old: mockSettlements[0],
      });
      expect(softDeleteSettlement).toHaveBeenCalledWith(mockDb, 'settle-1');
      expect(onUpdateMock).toHaveBeenCalledTimes(3);

      // Trigger realtime DELETE event for ledger_state
      eventCallbackLedgerState({
        eventType: 'DELETE',
        old: mockLedgerState[0],
      });
      expect(softDeleteLedgerState).toHaveBeenCalledWith(mockDb, 'ls-1');
      expect(getLedgerState).toHaveBeenCalledWith(mockDb, 'key-123');
      expect(onUpdateMock).toHaveBeenCalledTimes(4);
    });
  });
});

describe('syncAll', () => {
  let mockDb: any;

  beforeEach(() => {
    mockDb = {
      getFirstSync: jest.fn().mockReturnValue({ count: 0 }),
    };
    jest.clearAllMocks();
  });

    it('runs syncAll successfully and updates Zustand stores', async () => {
      const res = await syncAll(mockDb, 'key-123');
      expect(res.success).toBe(true);
      expect(res.syncedCount).toBe(0);
      expect(res.errors).toEqual([]);

      // Check query calls
      expect(getPendingSyncRecords).toHaveBeenCalledWith(mockDb, 'key-123');
      expect(getUnsettledLogs).toHaveBeenCalledWith(mockDb, 'key-123');
      expect(getCategories).toHaveBeenCalledWith(mockDb, 'key-123');
      expect(getLedgerState).toHaveBeenCalledWith(mockDb, 'key-123');
    });
  });

