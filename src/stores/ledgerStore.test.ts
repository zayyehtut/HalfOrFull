import { useLedgerStore } from './ledgerStore';
import { useSyncStore } from './syncStore';
import { DbError } from '../db/queries';
import type { Log, Ledger, Settlement, LedgerState } from '../types';

const mockInsertLog = jest.fn();
const mockSoftDeleteLog = jest.fn();
const mockSettleAllLogs = jest.fn();
const mockUndoSettlement = jest.fn();
const mockGetLedgerState = jest.fn();
const mockUpdateSettleRequest = jest.fn();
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
    insertLog: (...args: unknown[]) => mockInsertLog(...args),
    softDeleteLog: (...args: unknown[]) => mockSoftDeleteLog(...args),
    settleAllLogs: (...args: unknown[]) => mockSettleAllLogs(...args),
    undoSettlement: (...args: unknown[]) => mockUndoSettlement(...args),
    getLedgerState: (...args: unknown[]) => mockGetLedgerState(...args),
    updateSettleRequest: (...args: unknown[]) => mockUpdateSettleRequest(...args),
  };
});

const mockLedger: Ledger = {
  id: 'ledger-1',
  ledger_key: 'key-123',
  name: 'Test Ledger',
  short_code: 'HF-TEST',
  role: 'owner',
  created_at: '2024-01-01T00:00:00.000Z',
  deleted_at: null,
};

describe('ledgerStore', () => {
  beforeEach(() => {
    useLedgerStore.getState().reset();
    useSyncStore.getState().reset();
    jest.clearAllMocks();
    mockGetDatabase.mockReturnValue({});
  });

  it('adds a log and updates balance', async () => {
    const inserted: Log = {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      description: null,
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
      created_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    mockInsertLog.mockReturnValue(inserted);
    useLedgerStore.setState({ currentLedger: mockLedger });

    const result = await useLedgerStore.getState().addLog({
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      description: null,
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
    });

    expect(result).toEqual(inserted);
    expect(useLedgerStore.getState().logs).toEqual([inserted]);
    expect(useLedgerStore.getState().netBalance).toBe(50);
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('removes a log and updates state', async () => {
    const log: Log = {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      description: null,
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
      created_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    useLedgerStore.setState({ currentLedger: mockLedger, logs: [log] });
    mockSoftDeleteLog.mockReturnValue('2024-01-02T00:00:00.000Z');

    await useLedgerStore.getState().removeLog('log-1');

    const updated = useLedgerStore.getState().logs[0];
    expect(updated?.deleted_at).toBe('2024-01-02T00:00:00.000Z');
    expect(updated?.sync_status).toBe('pending');
    expect(useLedgerStore.getState().netBalance).toBe(0);
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('prevents deleting a log paid by someone else', async () => {
    const log: Log = {
      id: 'log-2',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      description: null,
      paid_by: 'member',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
      created_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    useLedgerStore.setState({ currentLedger: mockLedger, logs: [log] });

    await expect(useLedgerStore.getState().removeLog('log-2')).rejects.toThrow(
      'You can only delete expenses you paid for'
    );
    expect(useLedgerStore.getState().error?.type).toBe('validation');
    expect(mockSoftDeleteLog).not.toHaveBeenCalled();
  });

  it('allows a payer to delete their own log', async () => {
    const log: Log = {
      id: 'log-3',
      ledger_key: 'key-123',
      amount: 80,
      category_id: 'cat-1',
      description: null,
      paid_by: 'owner',
      split_type: 'full',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
      created_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    useLedgerStore.setState({ currentLedger: mockLedger, logs: [log] });
    mockSoftDeleteLog.mockReturnValue('2024-01-02T00:00:00.000Z');

    await useLedgerStore.getState().removeLog('log-3');

    const updated = useLedgerStore.getState().logs[0];
    expect(updated?.deleted_at).toBe('2024-01-02T00:00:00.000Z');
    expect(updated?.sync_status).toBe('pending');
    expect(useLedgerStore.getState().netBalance).toBe(0);
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('settles all logs and updates state', async () => {
    const log: Log = {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      description: null,
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
      created_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    const settlement: Settlement = {
      id: 'settle-1',
      ledger_key: 'key-123',
      settled_by: 'owner',
      settled_at: '2024-01-02T00:00:00.000Z',
      deleted_at: null,
      sync_status: 'pending',
    };
    useLedgerStore.setState({ currentLedger: mockLedger, logs: [log] });
    mockSettleAllLogs.mockReturnValue(settlement);

    const result = await useLedgerStore.getState().settleAll('owner');

    expect(result).toEqual(settlement);
    expect(useLedgerStore.getState().logs[0]?.status).toBe('settled');
    expect(useLedgerStore.getState().logs[0]?.settlement_id).toBe('settle-1');
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('throws not_found when settling without a ledger', async () => {
    await expect(useLedgerStore.getState().settleAll('owner')).rejects.toThrow('No active ledger');
    expect(useLedgerStore.getState().error?.type).toBe('not_found');
  });

  it('undoes a settlement and reverts logs', async () => {
    const log: Log = {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      description: null,
      paid_by: 'owner',
      split_type: 'half',
      status: 'settled',
      settlement_id: 'settle-1',
      deleted_at: null,
      created_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    useLedgerStore.setState({ currentLedger: mockLedger, logs: [log] });
    mockUndoSettlement.mockReturnValue(undefined);

    await useLedgerStore.getState().undoSettle('settle-1');

    const updated = useLedgerStore.getState().logs[0];
    expect(updated?.status).toBe('unsettled');
    expect(updated?.settlement_id).toBeNull();
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('clears error state', () => {
    useLedgerStore.setState({
      error: new DbError('database', 'oops'),
    });

    useLedgerStore.getState().clearError();

    expect(useLedgerStore.getState().error).toBeNull();
  });

  it('requests settlement and updates state', async () => {
    const ledgerState: LedgerState = {
      id: 'ls-1',
      ledger_key: 'key-123',
      settle_requested_by: 'owner',
      created_at: '2024-01-01T00:00:00.000Z',
      updated_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    useLedgerStore.setState({ currentLedger: mockLedger });
    mockUpdateSettleRequest.mockReturnValue(undefined);
    mockGetLedgerState.mockReturnValue(ledgerState);

    await useLedgerStore.getState().requestSettle('owner');

    expect(mockUpdateSettleRequest).toHaveBeenCalledWith({}, 'key-123', 'owner');
    expect(useLedgerStore.getState().ledgerState).toEqual(ledgerState);
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('cancels settlement request and updates state', async () => {
    const ledgerState: LedgerState = {
      id: 'ls-1',
      ledger_key: 'key-123',
      settle_requested_by: null,
      created_at: '2024-01-01T00:00:00.000Z',
      updated_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    useLedgerStore.setState({ currentLedger: mockLedger, ledgerState: { ...ledgerState, settle_requested_by: 'owner' } });
    mockUpdateSettleRequest.mockReturnValue(undefined);
    mockGetLedgerState.mockReturnValue(ledgerState);

    await useLedgerStore.getState().cancelSettleRequest('key-123');

    expect(mockUpdateSettleRequest).toHaveBeenCalledWith({}, 'key-123', null);
    expect(useLedgerStore.getState().ledgerState).toEqual(ledgerState);
    expect(useSyncStore.getState().pendingCount).toBe(1);
  });

  it('clears settle request when settling all', async () => {
    const log: Log = {
      id: 'log-1',
      ledger_key: 'key-123',
      amount: 100,
      category_id: 'cat-1',
      description: null,
      paid_by: 'owner',
      split_type: 'half',
      status: 'unsettled',
      settlement_id: null,
      deleted_at: null,
      created_at: '2024-01-01T00:00:00.000Z',
      sync_status: 'pending',
    };
    const settlement: Settlement = {
      id: 'settle-1',
      ledger_key: 'key-123',
      settled_by: 'owner',
      settled_at: '2024-01-02T00:00:00.000Z',
      deleted_at: null,
      sync_status: 'pending',
    };
    const clearedState: LedgerState = {
      id: 'ls-1',
      ledger_key: 'key-123',
      settle_requested_by: null,
      created_at: '2024-01-01T00:00:00.000Z',
      updated_at: '2024-01-02T00:00:00.000Z',
      sync_status: 'pending',
    };
    useLedgerStore.setState({
      currentLedger: mockLedger,
      logs: [log],
      ledgerState: { ...clearedState, settle_requested_by: 'member' },
    });
    mockSettleAllLogs.mockReturnValue(settlement);
    mockUpdateSettleRequest.mockReturnValue(undefined);
    mockGetLedgerState.mockReturnValue(clearedState);

    await useLedgerStore.getState().settleAll('owner');

    expect(mockUpdateSettleRequest).toHaveBeenCalledWith({}, 'key-123', null);
    expect(useLedgerStore.getState().ledgerState?.settle_requested_by).toBeNull();
    expect(useSyncStore.getState().pendingCount).toBe(2);
  });
});
