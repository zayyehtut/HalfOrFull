import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLedgerStore } from '@/stores/ledgerStore';
import { getAllLogs, getSettlements, getAllCategoriesIncludingDeleted } from '@/db/queries';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { Spacing, Gap } from '@/constants/spacing';
import { NeoHeader, NeoCard, NeoEmptyState, NeoLogRow } from '@/components/neo';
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

  // Section-level grouping: split logs by status so each section's title
  // carries the status, removing the need for a per-row status pill.
  const unsettledLogs = logs.filter((l) => l.status === 'unsettled');
  const settledLogs = logs.filter((l) => l.status === 'settled');

  const renderLogRow = (item: Log, index: number) => {
    const isPaidByMe = item.paid_by === myRole;
    const category = categoryMap.get(item.category_id);
    const meta = `${formatDate(item.created_at)} · ${isPaidByMe ? 'PAID BY YOU' : 'PAID BY PARTNER'}`;

    return (
      <View key={item.id}>
        {index > 0 && <View style={styles.separator} />}
        <NeoLogRow log={item} category={category} myRole={myRole} meta={meta} />
      </View>
    );
  };

  const renderSection = (
    title: string,
    items: Log[],
    cardStyleMarginBottom: number,
  ) => {
    if (items.length === 0) return null;

    return (
      <NeoCard
        style={{
          marginBottom: cardStyleMarginBottom,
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
        {items.map((item, index) => renderLogRow(item, index))}
      </NeoCard>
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

            {renderSection('UNSETTLED', unsettledLogs, Gap.betweenCards)}
            {renderSection('SETTLED', settledLogs, Spacing.lg)}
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
    paddingHorizontal: Gap.screenHorizontal,
    paddingTop: Gap.screenTop,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginBottom: Gap.betweenCards,
  },
  summaryCard: {
    flex: 1,
    position: 'relative',
    marginRight: 6,
    marginBottom: 6,
  },
  summaryInner: {
    padding: Spacing.lg,
    alignItems: 'center',
  },
  summaryValue: {
    ...Typography.stat,
    color: Colors.onBackground,
  },
  summaryLabel: {
    ...Typography.captionBold,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    marginTop: Spacing.xs,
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
  separator: {
    height: 3,
    backgroundColor: Colors.border,
  },
});
