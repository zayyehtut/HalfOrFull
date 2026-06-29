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
import { resolveIcon } from '@/utils/resolveIcon';
import { NeoHeader, NeoIconButton, NeoCard, NeoEmptyState } from '@/components/neo';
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
              const categoryName = category?.name || 'Other';

              const categoryIcon = resolveIcon(category?.icon);

              const displayAmount = item.split_type === 'half' ? item.amount / 2 : item.amount;
              const sign = isPaidByMe ? '+' : '-';
              const iconBg = isPaidByMe ? Colors.primaryContainer : Colors.surfaceContainerHighest;
              const amountBg = isPaidByMe ? 'rgba(74, 222, 128, 0.15)' : 'rgba(248, 113, 113, 0.15)';
              const amountTextColor = isPaidByMe ? Colors.statusPositiveBg : Colors.statusNegativeBg;

              const logRow = (
                <Pressable
                  style={({ pressed }) => [
                    styles.logRow,
                    pressed && { backgroundColor: Colors.surfaceContainer }
                  ]}
                >
                  <View style={[styles.iconContainer, { backgroundColor: iconBg }]}>
                    <MaterialIcons name={categoryIcon} size={32} color={Colors.onBackground} />
                  </View>

                  <View style={styles.logMiddle}>
                    <Text style={styles.logCategory}>{categoryName.toUpperCase()}</Text>
                    <Text style={styles.logMeta}>
                      {isPaidByMe ? 'PAID BY YOU' : 'PAID BY PARTNER'} - {item.split_type.toUpperCase()}
                    </Text>
                    {item.description ? (
                      <Text style={styles.logDesc}>{item.description}</Text>
                    ) : null}
                  </View>

                  <View style={[styles.amountContainer, { backgroundColor: amountBg }]}>
                    <Text style={[styles.logAmount, { color: amountTextColor }]}>
                      {sign}${displayAmount.toFixed(2)}
                    </Text>
                  </View>
                </Pressable>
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
                      {logRow}
                    </Swipeable>
                  ) : (
                    logRow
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
    paddingTop: 24,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  balanceBadgeOuter: {
    position: 'relative',
    marginRight: 6,
    marginBottom: 12,
    transform: [{ rotate: '-2deg' }],
  },
  balanceBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  balanceBadgeText: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    color: Colors.onBackground,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  balanceAmount: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 72,
    color: Colors.onBackground,
    letterSpacing: -2,
    textAlign: 'center',
  },

  // ── Scrollable Logs Section ──
  scrollContent: {
    paddingHorizontal: 20,
  },
  cardHeaderInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    color: Colors.onBackground,
  },
  cardSubtitle: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
  },

  // ── Log row styles ──
  logRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 80,
  },
  iconContainer: {
    width: 64,
    borderRightWidth: 3,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logMiddle: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
  },
  logCategory: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onBackground,
  },
  logMeta: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  logDesc: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  amountContainer: {
    paddingHorizontal: 16,
    borderLeftWidth: 3,
    borderColor: Colors.border,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  logAmount: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    textShadowColor: Colors.shadow,
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0,
  },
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
