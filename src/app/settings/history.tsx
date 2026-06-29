import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLedgerStore } from '@/stores/ledgerStore';
import { getAllLogs, getSettlements, getAllCategoriesIncludingDeleted } from '@/db/queries';
import { Colors } from '@/constants/colors';
import { resolveIcon } from '@/utils/resolveIcon';
import { NeoHeader, NeoCard, NeoEmptyState } from '@/components/neo';
import { neoShadowStyle, neoBorder } from '@/components/neo/neoStyles';
import type { Log, Category } from '@/types';

function formatDate(iso: string): string {
  const d = new Date(iso);
  const month = d.toLocaleString('en-US', { month: 'short' });
  const day = d.getDate();
  const hour = d.getHours();
  const minute = d.getMinutes().toString().padStart(2, '0');
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${month} ${day}, ${displayHour}:${minute} ${ampm}`;
}

export default function HistoryScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { currentLedger } = useLedgerStore();

  const ledgerKey = currentLedger?.ledger_key;
  const logs = ledgerKey ? getAllLogs(db, ledgerKey) : [];
  const settlements = ledgerKey ? getSettlements(db, ledgerKey) : [];
  const allCats = ledgerKey ? getAllCategoriesIncludingDeleted(db, ledgerKey) : [];
  const categoryMap = new Map<string, Category>(allCats.map((c) => [c.id, c] as const));

  const myRole = currentLedger?.role ?? 'owner';
  const totalSettledAmount = logs
    .filter((l) => l.status === 'settled')
    .reduce((sum, l) => sum + l.amount, 0);

  const renderLogRow = (item: Log, index: number) => {
    const isPaidByMe = item.paid_by === myRole;
    const category = categoryMap.get(item.category_id);
    const categoryName = category?.name || 'Other';
    const categoryIcon = resolveIcon(category?.icon);
    const displayAmount = item.split_type === 'half' ? item.amount / 2 : item.amount;
    const sign = isPaidByMe ? '+' : '-';
    const iconBg = isPaidByMe ? Colors.primaryContainer : Colors.surfaceContainerHighest;

    return (
      <View key={item.id}>
        {index > 0 && <View style={styles.separator} />}
        <View style={styles.logRow}>
          <View style={[styles.iconContainer, { backgroundColor: iconBg }]}>
            <MaterialIcons name={categoryIcon} size={28} color={Colors.onBackground} />
          </View>

          <View style={styles.logMiddle}>
            <Text style={styles.logCategory}>{categoryName.toUpperCase()}</Text>
            <Text style={styles.logMeta}>
              {formatDate(item.created_at)} · {isPaidByMe ? 'PAID BY YOU' : 'PAID BY PARTNER'}
            </Text>
            {item.description ? (
              <Text style={styles.logDesc}>{item.description}</Text>
            ) : null}
          </View>

          <View style={styles.logRight}>
            <Text
              style={[
                styles.logAmount,
                { color: isPaidByMe ? Colors.statusPositiveBg : Colors.statusNegative },
              ]}
            >
              {sign}${displayAmount.toFixed(2)}
            </Text>
            <View style={styles.statusPillRow}>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: item.status === 'settled' ? Colors.surfaceContainerHighest : Colors.primaryContainer },
                ]}
              >
                <Text style={styles.statusPillText}>
                  {item.status === 'settled' ? 'SETTLED' : 'UNSETTLED'}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <NeoHeader
        title="HISTORY"
        titleSize="small"
        backAction={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {logs.length === 0 ? (
          <NeoEmptyState
            icon="receipt-long"
            title="NO EXPENSES YET"
            subtitle="EXPENSES YOU LOG WILL APPEAR HERE, INCLUDING SETTLED ONES."
          />
        ) : (
          <>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <View style={neoShadowStyle()} />
                <View style={[neoBorder, styles.summaryInner, { backgroundColor: Colors.surfaceContainerLowest }]}>
                  <Text style={styles.summaryValue}>{settlements.length}</Text>
                  <Text style={styles.summaryLabel}>SETTLEMENTS</Text>
                </View>
              </View>
              <View style={styles.summaryCard}>
                <View style={neoShadowStyle()} />
                <View style={[neoBorder, styles.summaryInner, { backgroundColor: Colors.surfaceContainerLowest }]}>
                  <Text style={styles.summaryValue}>${totalSettledAmount.toFixed(2)}</Text>
                  <Text style={styles.summaryLabel}>TOTAL SETTLED</Text>
                </View>
              </View>
            </View>

            <NeoCard
              style={{ marginBottom: 32, padding: 0, backgroundColor: Colors.surfaceContainerLowest }}
              header={
                <View style={styles.cardHeaderInner}>
                  <Text style={styles.cardTitle}>ALL EXPENSES</Text>
                  <Text style={styles.cardSubtitle}>
                    {logs.length} {logs.length === 1 ? 'ITEM' : 'ITEMS'}
                  </Text>
                </View>
              }
            >
              {logs.map((item, index) => renderLogRow(item, index))}
            </NeoCard>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 32,
  },
  summaryCard: {
    flex: 1,
    position: 'relative',
    marginRight: 6,
    marginBottom: 6,
  },
  summaryInner: {
    padding: 16,
    alignItems: 'center',
  },
  summaryValue: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 32,
    color: Colors.onBackground,
  },
  summaryLabel: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 4,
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
  logRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 72,
  },
  iconContainer: {
    width: 56,
    borderRightWidth: 3,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logMiddle: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  logCategory: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onBackground,
  },
  logMeta: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  logDesc: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  logRight: {
    paddingHorizontal: 12,
    borderLeftWidth: 3,
    borderColor: Colors.border,
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
  },
  logAmount: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 18,
  },
  statusPillRow: {
    flexDirection: 'row',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  statusPillText: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 9,
    color: Colors.onBackground,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  separator: {
    height: 3,
    backgroundColor: Colors.border,
  },
});
