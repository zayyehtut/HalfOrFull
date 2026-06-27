import type { SQLiteDatabase } from 'expo-sqlite';
import { createTestDatabase } from '../db/testDatabase';
import { initializeDatabase, insertLedger, getUnsettledLogs } from '../db/queries';
import { setDatabase } from '../db/database';
import { useLedgerStore } from './ledgerStore';
import { useCategoryStore } from './categoryStore';
import { useSyncStore } from './syncStore';
import type { Ledger } from '../types';

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'test-uuid-' + Math.random().toString(36).slice(2, 9),
}));

describe('ledgerStore actions with real SQLite', () => {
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

    useLedgerStore.getState().reset();
    useCategoryStore.getState().reset();
    useSyncStore.getState().reset();

    useLedgerStore.getState().setCurrentLedger(ledger);
  });

  it('addLog inserts into SQLite and updates state', async () => {
    const category = await useCategoryStore
      .getState()
      .addCategory({ ledger_key: ledger.ledger_key, name: 'Food', icon: 'fastfood' });

    const saved = await useLedgerStore.getState().addLog({
      id: 'log-1',
      ledger_key: ledger.ledger_key,
      amount: 100,
      category_id: category.id,
      description: 'Dinner',
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
    });

    const state = useLedgerStore.getState();
    expect(state.logs).toHaveLength(1);
    expect(state.logs[0].id).toBe(saved.id);
    expect(state.logs[0].sync_status).toBe('pending');
    expect(state.netBalance).toBe(50);

    expect(useSyncStore.getState().pendingCount).toBe(2);

    const fromDb = getUnsettledLogs(db, ledger.ledger_key);
    expect(fromDb).toHaveLength(1);
    expect(fromDb[0].description).toBe('Dinner');
    expect(fromDb[0].paid_by).toBe('owner');
  });

  it('removeLog soft-deletes in SQLite and updates state', async () => {
    const category = await useCategoryStore
      .getState()
      .addCategory({ ledger_key: ledger.ledger_key, name: 'Temp', icon: 'delete' });

    const saved = await useLedgerStore.getState().addLog({
      id: 'log-2',
      ledger_key: ledger.ledger_key,
      amount: 80,
      category_id: category.id,
      description: 'Taxi',
      paid_by: 'owner',
      split_type: 'full',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
    });

    await useLedgerStore.getState().removeLog(saved.id);

    const state = useLedgerStore.getState();
    expect(state.logs[0].deleted_at).toBeTruthy();
    expect(state.logs[0].sync_status).toBe('pending');
    expect(state.netBalance).toBe(0);

    const fromDb = getUnsettledLogs(db, ledger.ledger_key);
    expect(fromDb).toHaveLength(0);
  });

  it('settleAll settles logs in SQLite and updates state', async () => {
    const category = await useCategoryStore
      .getState()
      .addCategory({ ledger_key: ledger.ledger_key, name: 'Bills', icon: 'receipt' });

    await useLedgerStore.getState().addLog({
      id: 'log-3',
      ledger_key: ledger.ledger_key,
      amount: 100,
      category_id: category.id,
      description: 'Gas',
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
    });

    await useLedgerStore.getState().addLog({
      id: 'log-4',
      ledger_key: ledger.ledger_key,
      amount: 50,
      category_id: category.id,
      description: 'Water',
      paid_by: 'member',
      split_type: 'full',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
    });

    const settlement = await useLedgerStore.getState().settleAll('owner');

    const state = useLedgerStore.getState();
    expect(state.logs.every((log) => log.status === 'settled')).toBe(true);
    expect(state.logs.every((log) => log.settlement_id === settlement.id)).toBe(true);
    expect(state.netBalance).toBe(0);

    const fromDb = getUnsettledLogs(db, ledger.ledger_key);
    expect(fromDb).toHaveLength(0);
  });

  it('throws not_found when settling without a ledger', async () => {
    useLedgerStore.getState().setCurrentLedger(null);

    await expect(useLedgerStore.getState().settleAll('owner')).rejects.toThrow(
      'No active ledger'
    );
    expect(useLedgerStore.getState().error?.type).toBe('not_found');
  });

  it('requests and cancels settlement', async () => {
    await useLedgerStore.getState().requestSettle('owner');

    let state = useLedgerStore.getState();
    expect(state.ledgerState?.settle_requested_by).toBe('owner');
    expect(state.ledgerState?.sync_status).toBe('pending');
    expect(useSyncStore.getState().pendingCount).toBe(1);

    await useLedgerStore.getState().cancelSettleRequest(ledger.ledger_key);

    state = useLedgerStore.getState();
    expect(state.ledgerState?.settle_requested_by).toBeNull();
    expect(useSyncStore.getState().pendingCount).toBe(2);
  });

  it('clears settle request when settling all', async () => {
    await useLedgerStore.getState().requestSettle('owner');
    expect(useLedgerStore.getState().ledgerState?.settle_requested_by).toBe('owner');

    const category = await useCategoryStore
      .getState()
      .addCategory({ ledger_key: ledger.ledger_key, name: 'Bills', icon: 'receipt' });

    await useLedgerStore.getState().addLog({
      id: 'log-settle',
      ledger_key: ledger.ledger_key,
      amount: 100,
      category_id: category.id,
      description: 'Gas',
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
    });

    await useLedgerStore.getState().settleAll('owner');

    expect(useLedgerStore.getState().ledgerState?.settle_requested_by).toBeNull();
    expect(useSyncStore.getState().pendingCount).toBe(5);
  });
});
