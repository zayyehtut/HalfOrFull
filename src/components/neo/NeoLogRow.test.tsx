import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import type { Log, Role, Category } from '../../types';
import { NeoLogRow } from './NeoLogRow';

const LEDGER_KEY = 'test-ledger-key';

const createLog = (overrides: Partial<Log> = {}): Log => ({
  id: 'log-1',
  ledger_key: LEDGER_KEY,
  amount: 100,
  category_id: 'cat-1',
  paid_by: 'owner',
  split_type: 'half',
  status: 'unsettled',
  created_at: '2026-06-30T10:00:00Z',
  deleted_at: null,
  sync_status: 'pending',
  ...overrides,
});

const createCategory = (overrides: Partial<Category> = {}): Category => ({
  id: 'cat-1',
  ledger_key: LEDGER_KEY,
  name: 'Eat Out',
  icon: 'restaurant',
  is_default: true,
  sort_order: 0,
  created_at: '2026-06-30T10:00:00Z',
  deleted_at: null,
  sync_status: 'synced',
  ...overrides,
});

const OWNER = 'owner' as Role;

describe('NeoLogRow', () => {
  it('renders a positive sign and halved amount when paid by the current user (half split)', async () => {
    const log = createLog({ amount: 100, paid_by: 'owner', split_type: 'half' });
    const { getByTestId } = await render(
      <NeoLogRow log={log} category={createCategory()} myRole={OWNER} meta="PAID BY YOU · HALF" />
    );
    expect(getByTestId('log-amount').props.children).toBe('+$50.00');
  });

  it('renders a negative sign when paid by the partner', async () => {
    const log = createLog({ amount: 100, paid_by: 'member', split_type: 'half' });
    const { getByTestId } = await render(
      <NeoLogRow log={log} category={createCategory()} myRole={OWNER} meta="PAID BY PARTNER · HALF" />
    );
    expect(getByTestId('log-amount').props.children).toBe('-$50.00');
  });

  it('renders the full amount when split_type is "full"', async () => {
    const log = createLog({ amount: 80, paid_by: 'owner', split_type: 'full' });
    const { getByTestId } = await render(
      <NeoLogRow log={log} category={createCategory()} myRole={OWNER} meta="PAID BY YOU · FULL" />
    );
    expect(getByTestId('log-amount').props.children).toBe('+$80.00');
  });

  it('renders the category name uppercased', async () => {
    const log = createLog();
    const { getByText } = await render(
      <NeoLogRow log={log} category={createCategory({ name: 'Groceries' })} myRole={OWNER} meta="PAID BY YOU" />
    );
    expect(getByText('GROCERIES')).toBeTruthy();
  });

  it('falls back to "OTHER" when no category is provided', async () => {
    const log = createLog();
    const { getByText } = await render(
      <NeoLogRow log={log} myRole={OWNER} meta="PAID BY YOU" />
    );
    expect(getByText('OTHER')).toBeTruthy();
  });

  it('renders the pre-computed meta line', async () => {
    const log = createLog();
    const { getByText } = await render(
      <NeoLogRow log={log} category={createCategory()} myRole={OWNER} meta="Jun 30 · PAID BY YOU" />
    );
    expect(getByText('Jun 30 · PAID BY YOU')).toBeTruthy();
  });

  it('renders the description when present', async () => {
    const log = createLog({ description: 'Dinner at the spot' });
    const { getByText } = await render(
      <NeoLogRow log={log} category={createCategory()} myRole={OWNER} meta="PAID BY YOU" />
    );
    expect(getByText('Dinner at the spot')).toBeTruthy();
  });

  it('does not render a description node when absent', async () => {
    const log = createLog({ description: null });
    const { queryByText } = await render(
      <NeoLogRow log={log} category={createCategory()} myRole={OWNER} meta="PAID BY YOU" />
    );
    expect(queryByText('Dinner at the spot')).toBeNull();
  });

  it('fires onPress when pressed and a handler is provided', async () => {
    const log = createLog();
    const onPress = jest.fn();
    const { getByTestId } = await render(
      <NeoLogRow
        log={log}
        category={createCategory()}
        myRole={OWNER}
        meta="PAID BY YOU"
        onPress={onPress}
        testID="log-row"
      />
    );
    await fireEvent.press(getByTestId('log-row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
