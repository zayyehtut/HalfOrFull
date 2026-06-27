import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Alert } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import { NeoButton, NeoCard, NeoEmptyState, NeoHeader, NeoPill } from '@/components/neo';
import { useLedgerStore } from '@/stores/ledgerStore';
import { useSyncStore } from '@/stores/syncStore';
import { getPendingSyncRecords } from '@/db/queries';
import { syncAll } from '@/utils/sync';
import { Colors } from '@/constants/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SyncHistoryScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { currentLedger } = useLedgerStore();
  const { setPendingCount } = useSyncStore();

  const [pendingLogs, setPendingLogs] = useState<any[]>([]);
  const [syncing, setSyncing] = useState(false);

  // Fetch pending records from db
  const loadPendingRecords = useCallback(() => {
    if (!currentLedger?.ledger_key) return;

    try {
      const records = getPendingSyncRecords(db, currentLedger.ledger_key);
      const allPending = [
        ...records.logs.map((l) => ({ ...l, type: 'LOG EXPENSE' })),
        ...records.categories.map((c) => ({ ...c, type: 'NEW CATEGORY' })),
        ...records.settlements.map((s) => ({ ...s, type: 'SYSTEM SETTLE' })),
      ];
      setPendingLogs(allPending);
      setPendingCount(allPending.length);
    } catch (error) {
      console.error(error);
    }
  }, [db, currentLedger, setPendingCount]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPendingRecords();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPendingRecords]);

  const handleSyncNow = async () => {
    if (!currentLedger?.ledger_key) return;

    setSyncing(true);
    try {
      const result = await syncAll(db, currentLedger.ledger_key);
      loadPendingRecords();

      if (result.success) {
        Alert.alert('SUCCESS', 'ALL CHANGES UPLOADED SUCCESSFULLY');
      } else {
        const errorMsg = result.errors.join('\n') || 'AN ERROR OCCURRED DURING SYNC';
        Alert.alert('SYNC FAILED', errorMsg);
      }
    } catch (error: any) {
      console.error(error);
      Alert.alert('SYNC FAILED', error?.message || 'AN ERROR OCCURRED DURING SYNC');
    } finally {
      setSyncing(false);
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    let title = item.type;
    let subtitle = '';

    if (item.type === 'LOG EXPENSE') {
      subtitle = `${item.description || 'No Description'} · $${item.amount.toFixed(2)}`;
    } else if (item.type === 'NEW CATEGORY') {
      subtitle = `Category: ${item.name.toUpperCase()}`;
    } else if (item.type === 'SYSTEM SETTLE') {
      subtitle = `Settlement by ${item.settled_by.toUpperCase()}`;
    }

    return (
      <NeoCard style={styles.syncCard}>
        <View style={styles.syncRow}>
          <View style={styles.syncLeft}>
            <MaterialIcons
              name={item.deleted_at ? 'delete-sweep' : 'cloud-upload'}
              size={20}
              color={item.deleted_at ? Colors.error : Colors.primary}
            />
            <View>
              <Text style={styles.syncTitle}>
                {title} {item.deleted_at ? '(SOFT DELETED)' : ''}
              </Text>
              <Text style={styles.syncSubtitle}>{subtitle}</Text>
            </View>
          </View>
          <NeoPill variant="warning" label="PENDING" />
        </View>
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

      <FlatList
        data={pendingLogs}
        renderItem={renderItem}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <NeoEmptyState
            icon="cloud-done"
            title="ALL CHANGES SYNCED"
            subtitle="Your device is in sync with the ledger."
          />
        }
      />

      <NeoCard
        variant="subtle"
        style={{
          margin: 24,
          marginTop: 0,
          marginBottom: insets.bottom > 0 ? insets.bottom : 24,
        }}
      >
        <NeoButton
          title={syncing ? 'SYNCING...' : 'SYNC NOW'}
          onPress={handleSyncNow}
          variant="primary"
          disabled={syncing}
          fullWidth
        />
      </NeoCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContainer: {
    padding: 20,
    paddingBottom: 140,
    gap: 12,
  },
  syncCard: {
    padding: 12,
  },
  syncRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  syncTitle: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 12,
    color: Colors.onBackground,
  },
  syncSubtitle: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 11,
    color: Colors.outline,
    marginTop: 2,
  },
});
