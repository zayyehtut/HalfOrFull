import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeoButton, NeoCard, NeoEmptyState, NeoHeader } from '@/components/neo';
import { NeoErrorBanner } from '@/components/NeoErrorBanner';
import { useLedgerStore } from '@/stores/ledgerStore';
import { useSyncStore } from '@/stores/syncStore';
import { getPendingSyncRecords } from '@/db/queries';
import { syncAll } from '@/utils/sync';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { Spacing, Gap } from '@/constants/spacing';
import type { SyncStatus, Role } from '@/types';

/** A sync record flattened into a single UI-facing shape for the list. */
interface SyncRecordItem {
  id: string;
  type: 'LOG EXPENSE' | 'NEW CATEGORY' | 'SYSTEM SETTLE';
  sync_status: SyncStatus;
  deleted_at?: string | null;
  // Type-discriminated optional fields (present only on the relevant type):
  description?: string | null;
  amount?: number;
  name?: string;
  settled_by?: Role;
}

export default function SyncHistoryScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { currentLedger } = useLedgerStore();
  const { setPendingCount, setFailedCount, failedCount } = useSyncStore();

  const [syncRecords, setSyncRecords] = useState<SyncRecordItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  // Fetch pending and failed records from db
  const loadSyncRecords = useCallback(() => {
    if (!currentLedger?.ledger_key) return;

    try {
      const records = getPendingSyncRecords(db, currentLedger.ledger_key);
      const allRecords: SyncRecordItem[] = [
        ...records.logs.map((l) => ({ ...l, type: 'LOG EXPENSE' as const })),
        ...records.categories.map((c) => ({ ...c, type: 'NEW CATEGORY' as const })),
        ...records.settlements.map((s) => ({ ...s, type: 'SYSTEM SETTLE' as const })),
      ];
      const pending = allRecords.filter((r) => r.sync_status === 'pending');
      const failed = allRecords.filter((r) => r.sync_status === 'failed');
      setSyncRecords(allRecords);
      setPendingCount(pending.length);
      setFailedCount(failed.length);
    } catch (loadError) {
      console.error(loadError);
    }
  }, [db, currentLedger, setPendingCount, setFailedCount]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSyncRecords();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadSyncRecords]);

  const handleSync = async () => {
    if (!currentLedger?.ledger_key) return;

    setSyncing(true);
    setError('');
    try {
      const result = await syncAll(db, currentLedger.ledger_key);
      loadSyncRecords();

      if (result.success) {
        Alert.alert('SUCCESS', 'ALL CHANGES UPLOADED SUCCESSFULLY');
      } else {
        const errorMsg = result.errors.join('\n') || 'AN ERROR OCCURRED DURING SYNC';
        setError(errorMsg);
      }
    } catch (syncError) {
      console.error(syncError);
      const message = syncError instanceof Error ? syncError.message : 'AN ERROR OCCURRED DURING SYNC';
      setError(message);
    } finally {
      setSyncing(false);
    }
  };

  // Section-level grouping: split records by sync_status so each section's
  // title carries the status, removing the need for a per-row status pill.
  const pendingRecords = syncRecords.filter((r) => r.sync_status === 'pending');
  const failedRecords = syncRecords.filter((r) => r.sync_status === 'failed');

  const buildSubtitle = (item: SyncRecordItem): string => {
    if (item.type === 'LOG EXPENSE') {
      return `${item.description || 'No Description'} · $${(item.amount ?? 0).toFixed(2)}`;
    }
    if (item.type === 'NEW CATEGORY') {
      return `Category: ${(item.name ?? 'Unknown').toUpperCase()}`;
    }
    return `Settlement by ${(item.settled_by ?? 'unknown').toUpperCase()}`;
  };

  const renderRow = (item: SyncRecordItem, index: number) => {
    const subtitle = buildSubtitle(item);
    return (
      <View key={`${item.id}-${index}`}>
        {index > 0 && <View style={styles.separator} />}
        <View style={styles.syncRow}>
          <MaterialIcons
            name={item.deleted_at ? 'delete-sweep' : 'cloud-upload'}
            size={20}
            color={item.deleted_at ? Colors.error : Colors.primary}
          />
          <View style={styles.syncText}>
            <Text style={styles.syncTitle}>
              {item.type}{item.deleted_at ? ' (SOFT DELETED)' : ''}
            </Text>
            <Text style={styles.syncSubtitle}>{subtitle}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderSection = (
    title: string,
    items: SyncRecordItem[],
    marginBottom: number,
  ) => {
    if (items.length === 0) return null;

    return (
      <NeoCard
        style={{
          marginBottom,
          padding: 0,
          backgroundColor: Colors.surfaceContainerLowest,
        }}
        header={
          <View style={styles.cardHeaderInner}>
            <Text style={styles.cardTitle}>{title}</Text>
            <Text style={styles.cardSubtitle}>
              {items.length} {items.length === 1 ? 'ITEM' : 'ITEMS'}
            </Text>
          </View>
        }
      >
        {items.map((item, index) => renderRow(item, index))}
      </NeoCard>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <NeoHeader
        title="SYNC HISTORY"
        titleSize="small"
        backAction={() => router.back()}
      />

      <NeoErrorBanner
        message={error}
        onDismiss={() => setError('')}
        style={{ marginHorizontal: Gap.screenHorizontal, marginTop: Gap.screenTop }}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 140 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {syncRecords.length === 0 ? (
          <NeoEmptyState
            icon="cloud-done"
            title="ALL CHANGES SYNCED"
            subtitle="Your device is in sync with the ledger."
          />
        ) : (
          <>
            {renderSection('PENDING', pendingRecords, Gap.betweenCards)}
            {renderSection('FAILED', failedRecords, Spacing.lg)}
          </>
        )}
      </ScrollView>

      <NeoCard
        variant="subtle"
        style={{
          marginHorizontal: Spacing.x2l,
          marginBottom: insets.bottom > 0 ? insets.bottom : Spacing.x2l,
        }}
      >
        <View style={styles.buttonRow}>
          <View style={styles.buttonWrapper}>
            <NeoButton
              title={syncing ? 'SYNCING...' : 'SYNC NOW'}
              onPress={handleSync}
              variant="primary"
              disabled={syncing}
              fullWidth
            />
          </View>
          <View style={styles.buttonWrapper}>
            <NeoButton
              title="RETRY FAILED"
              onPress={handleSync}
              variant="danger"
              disabled={syncing || failedCount === 0}
              fullWidth
            />
          </View>
        </View>
      </NeoCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: Gap.screenHorizontal,
    paddingTop: Gap.screenTop,
  },
  cardHeaderInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    ...Typography.title,
    color: Colors.onBackground,
  },
  cardSubtitle: {
    ...Typography.label,
    color: Colors.onSurfaceVariant,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  syncText: {
    flex: 1,
  },
  syncTitle: {
    ...Typography.captionBold,
    color: Colors.onBackground,
  },
  syncSubtitle: {
    ...Typography.caption,
    color: Colors.outline,
    marginTop: Spacing.xs,
  },
  separator: {
    height: 3,
    backgroundColor: Colors.border,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  buttonWrapper: {
    flex: 1,
  },
});
