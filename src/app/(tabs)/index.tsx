import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, ScrollView, RefreshControl } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Swipeable } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';

import { useLedgerStore } from '@/stores/ledgerStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { getCategories, getAllCategoriesIncludingDeleted, getUnsettledLogs } from '@/db/queries';
import { syncAll } from '@/utils/sync';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { Spacing, Gap } from '@/constants/spacing';
import { NeoHeader, NeoIconButton, NeoCard, NeoEmptyState, NeoLogRow } from '@/components/neo';
import { neoShadowStyle, neoBorder } from '@/components/neo/neoStyles';
import type { Category } from '@/types';

export default function LedgerDashboard() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { currentLedger, logs, netBalance, removeLog, setLogs } = useLedgerStore();
  const { setCategories } = useCategoryStore();

  const [refreshing, setRefreshing] = useState(false);

  // Load categories and logs on mount
  useEffect(() => {
    if (currentLedger?.ledger_key) {
      const dbCats = getCategories(db, currentLedger.ledger_key);
      setCategories(dbCats);
      const dbLogs = getUnsettledLogs(db, currentLedger.ledger_key);
      setLogs(dbLogs);
    }
  }, [db, currentLedger, setCategories, setLogs]);

  // Category lookup including soft-deleted rows, so existing bills keep their
  // original label after a category is deleted. Always reads the latest from
  // SQLite so it stays correct after syncs and realtime updates.
  const categoryMap = currentLedger?.ledger_key
    ? new Map(getAllCategoriesIncludingDeleted(db, currentLedger.ledger_key).map((c) => [c.id, c] as const))
    : new Map<string, Category>();

  const handleRefresh = async () => {
    if (!currentLedger?.ledger_key) return;
    setRefreshing(true);
    try {
      await syncAll(db, currentLedger.ledger_key);
      // Reload logs (categoryMap re-reads from SQLite on next render)
      const dbLogs = getUnsettledLogs(db, currentLedger.ledger_key);
      setLogs(dbLogs);
    } catch (error) {
      console.error('Refresh sync failed:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteLog = (logId: string, amount: number) => {
    Alert.alert(
      'DELETE EXPENSE',
      `ARE YOU SURE YOU WANT TO DELETE THIS EXPENSE FOR $${amount.toFixed(2)}?`,
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'DELETE',
          style: 'destructive',
          onPress: async () => {
            if (!currentLedger?.ledger_key) return;
            await removeLog(logId);
          },
        },
      ]
    );
  };

  // Determine balance text and color
  let balanceLabel = 'ALL SETTLED';
  let balanceBg: string = Colors.surfaceContainerHighest;
  const absBalance = Math.abs(netBalance);

  if (netBalance > 0.005) {
    balanceLabel = 'YOU ARE OWED';
    balanceBg = Colors.statusPositiveBg;
  } else if (netBalance < -0.005) {
    balanceLabel = 'YOU OWE';
    balanceBg = Colors.statusNegativeBg;
  }

  // Filter out deleted logs
  const activeLogs = logs.filter((log) => log.deleted_at == null && log.status === 'unsettled');

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <NeoHeader
        title="HOME"
        titleSize="small"
        actions={
          <NeoIconButton iconName="settings" onPress={() => router.push('/settings')} />
        }
      />

      {/* Pinned Balance Hero */}
      <View style={styles.balanceSection}>
        <View style={styles.balanceBadgeOuter}>
          <View style={neoShadowStyle()} />
          <View style={[neoBorder, styles.balanceBadge, { backgroundColor: balanceBg }]}>
            <Text style={styles.balanceBadgeText}>{balanceLabel}</Text>
          </View>
        </View>
        <Text style={styles.balanceAmount}>${absBalance.toFixed(2)}</Text>
      </View>

      {/* Scrollable Logs Below */}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 96 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.onBackground} />
        }
      >
        <NeoCard
          style={{ marginBottom: 32, padding: 0, backgroundColor: Colors.surfaceContainerLowest }}
          header={
            <View style={styles.cardHeaderInner}>
              <Text style={styles.cardTitle}>UNSETTLED LOGS</Text>
              <Text style={styles.cardSubtitle}>
                {activeLogs.length} {activeLogs.length === 1 ? 'ITEM' : 'ITEMS'}
              </Text>
            </View>
          }
        >
          {activeLogs.length > 0 ? (
            activeLogs.map((item, index) => {
              const isPaidByMe = item.paid_by === currentLedger?.role;
              const category = categoryMap.get(item.category_id);
              const meta = `${isPaidByMe ? 'PAID BY YOU' : 'PAID BY PARTNER'} - ${item.split_type.toUpperCase()}`;

              const row = (
                <NeoLogRow
                  log={item}
                  category={category}
                  myRole={currentLedger!.role}
                  meta={meta}
                />
              );

              return (
                <View key={item.id}>
                  {index > 0 && <View style={styles.separator} />}
                  {isPaidByMe ? (
                    <Swipeable
                      renderRightActions={() => (
                        <Pressable
                          onPress={() => handleDeleteLog(item.id, item.amount)}
                          style={styles.deleteAction}
                        >
                          <MaterialIcons name="delete" size={28} color="#fff" />
                        </Pressable>
                      )}
                      onSwipeableOpen={() =>
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                      }
                    >
                      {row}
                    </Swipeable>
                  ) : (
                    row
                  )}
                </View>
              );
            })
          ) : (
            <NeoEmptyState
              icon="receipt-long"
              title="NO UNSETTLED EXPENSES"
              subtitle="TAP 'ADD' TAB TO LOG A NEW EXPENSE"
            />
          )}
        </NeoCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // ── Pinned Balance Hero ──
  balanceSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Spacing.x2l,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Gap.screenHorizontal,
  },
  balanceBadgeOuter: {
    position: 'relative',
    marginRight: 6,
    marginBottom: Spacing.md,
    transform: [{ rotate: '-2deg' }],
  },
  balanceBadge: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  balanceBadgeText: {
    ...Typography.title,
    color: Colors.onBackground,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  balanceAmount: {
    ...Typography.hero,
    color: Colors.onBackground,
    textAlign: 'center',
  },

  // ── Scrollable Logs Section ──
  scrollContent: {
    paddingHorizontal: Gap.screenHorizontal,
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

  // ── List-level row styles (row visual is in NeoLogRow) ──
  separator: {
    height: 3,
    backgroundColor: Colors.border,
  },
  deleteAction: {
    backgroundColor: Colors.statusNegative,
    width: 80,
    borderLeftWidth: 3,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
