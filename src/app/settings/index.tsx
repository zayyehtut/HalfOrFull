import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeoButton, NeoCard, NeoHeader, NeoDialog } from '@/components/neo';
import { NeoErrorBanner } from '@/components/NeoErrorBanner';
import { useLedgerStore } from '@/stores/ledgerStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useSyncStore } from '@/stores/syncStore';
import { useUIStore } from '@/stores/uiStore';
import { Colors } from '@/constants/colors';
import { Gap } from '@/constants/spacing';
import { deleteLedgerKey } from '@/utils/storage';

interface OptionCardProps {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  onPress?: () => void;
  disabled?: boolean;
}

function OptionCard({ icon, title, onPress, disabled = false }: OptionCardProps) {
  return (
    <NeoCard
      onPress={disabled ? undefined : onPress}
      style={[
        styles.pressableRow,
        disabled ? { opacity: 0.6 } : {}
      ]}
    >
      <View style={styles.optionLeft}>
        <View style={styles.iconBox}>
          <MaterialIcons name={icon} size={28} color={disabled ? Colors.outline : Colors.onBackground} />
        </View>
        <Text style={[styles.optionTitle, disabled && { color: Colors.outline }]}>{title.toUpperCase()}</Text>
      </View>
      {!disabled && <MaterialIcons name="chevron-right" size={24} color={Colors.onBackground} />}
    </NeoCard>
  );
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const resetLedgerStore = useLedgerStore((state) => state.reset);
  const resetCategoryStore = useCategoryStore((state) => state.reset);
  const resetSyncStore = useSyncStore((state) => state.reset);
  const setKeyShareOpen = useUIStore((s) => s.setKeyShareOpen);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [error, setError] = useState('');

  const handleResetLedger = () => {
    setResetDialogOpen(true);
  };

  const confirmReset = async () => {
    try {
      // 1. Wipe database tables
      db.runSync('DELETE FROM logs;');
      db.runSync('DELETE FROM categories;');
      db.runSync('DELETE FROM settlements;');
      db.runSync('DELETE FROM ledgers;');

      // 2. Clear Secure Store
      await deleteLedgerKey();

      // 3. Reset Zustand Stores
      resetLedgerStore();
      resetCategoryStore();
      resetSyncStore();

      // 4. Redirect to onboarding
      router.replace('/onboarding');
    } catch (error) {
      console.error(error);
      setError('FAILED TO RESET LEDGER.');
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <NeoHeader
        title="SETTINGS"
        titleSize="small"
        backAction={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <NeoErrorBanner
          message={error}
          onDismiss={() => setError('')}
          style={{ marginBottom: 16 }}
        />

        {/* Bento Option List */}
        <View style={styles.optionsList}>
          <OptionCard
            icon="vpn-key"
            title="Share Ledger Key"
            onPress={() => setKeyShareOpen(true)}
          />
          <OptionCard
            icon="sync"
            title="Sync Status & History"
            onPress={() => router.push('/sync-history')}
          />
          <OptionCard
            icon="category"
            title="Manage Categories"
            onPress={() => router.push('/settings/categories')}
          />
          <OptionCard
            icon="history"
            title="Expense History"
            onPress={() => router.push('/settings/history')}
          />

        </View>

        {/* Danger Zone */}
        <NeoCard variant="danger" style={{ marginTop: 32 }}>
          <View style={styles.dangerHeader}>
            <MaterialIcons name="warning" size={24} color={Colors.onErrorContainer} />
            <Text style={styles.dangerTitle}>DANGER ZONE</Text>
          </View>
          <Text style={styles.dangerDesc}>
            Actions here are permanent and cannot be undone. Wiping the ledger resets your local database, secure ledger key, and forces you to regenerate or join a ledger.
          </Text>

          {/* Reset Button */}
          <NeoButton title="RESET LEDGER" onPress={handleResetLedger} variant="danger" fullWidth />
        </NeoCard>
      </ScrollView>

      {/* Reset Confirmation Dialog */}
      <NeoDialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        title="RESET LEDGER"
        description="This will permanently delete all your data. This action cannot be undone."
        actions={[
          { label: 'CANCEL', onPress: () => setResetDialogOpen(false), variant: 'secondary' },
          { label: 'RESET', onPress: confirmReset, variant: 'danger' },
        ]}
      />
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
    paddingTop: 32,
    paddingBottom: 40,
  },
  optionsList: {
    gap: 16,
    marginBottom: 16,
  },
  pressableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 3,
    borderColor: Colors.border,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitle: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 18,
    color: Colors.onBackground,
  },
  dangerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  dangerTitle: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 18,
    color: Colors.onErrorContainer,
  },
  dangerDesc: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 14,
    color: Colors.onErrorContainer,
    lineHeight: 20,
    marginBottom: Gap.textToCta,
  },
});
