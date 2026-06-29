import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  ArchivoNarrow_400Regular,
  ArchivoNarrow_700Bold,
} from '@expo-google-fonts/archivo-narrow';
import {
  HankenGrotesk_400Regular,
  HankenGrotesk_700Bold,
} from '@expo-google-fonts/hanken-grotesk';

import { useLedgerStore } from '@/stores/ledgerStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useUIStore } from '@/stores/uiStore';
import { getLedger, getUnsettledLogs, initializeDatabase, getCategories, getLedgerState, deduplicateCategories } from '@/db/queries';
import { setDatabase } from '@/db/database';
import { Colors } from '@/constants/colors';
import { getSupabaseClient } from '@/utils/supabase';
import { SupabaseSyncService, syncAll } from '@/utils/sync';
import { startSyncCoordinator, stopSyncCoordinator } from '@/utils/syncCoordinator';
import { getLedgerKey } from '@/utils/storage';
import KeyShareSheet from '@/components/KeyShareSheet';
import { ErrorBoundary } from '@/components/ErrorBoundary';

// Keep splash screen visible until fonts and storage hydrate
SplashScreen.preventAutoHideAsync();

function AppContent() {
  const db = useSQLiteContext();
  const { isOnboarded, currentLedger, setCurrentLedger, setLogs, setLedgerState, setIsOnboarded } = useLedgerStore();
  const keyShareOpen = useUIStore((s) => s.keyShareOpen);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setDatabase(db);
  }, [db]);

  useEffect(() => {
    async function loadLedger() {
      try {
        const ledgerKey = await getLedgerKey();
        if (ledgerKey) {
          const ledger = getLedger(db, ledgerKey);
          if (ledger) {
            setCurrentLedger(ledger);
            const logs = getUnsettledLogs(db, ledgerKey);
            setLogs(logs);
            // Collapse duplicate categories left over from pre-deterministic seeding.
            deduplicateCategories(db, ledgerKey);
            const categories = getCategories(db, ledgerKey);
            useCategoryStore.getState().setCategories(categories);
            const ledgerState = getLedgerState(db, ledgerKey);
            setLedgerState(ledgerState);
            setIsOnboarded(true);
          } else {
            setIsOnboarded(false);
          }
        } else {
          setIsOnboarded(false);
        }
      } catch (error) {
        console.error('Failed to load ledger from SQLite / SecureStore:', error);
        setIsOnboarded(false);
      } finally {
        setIsHydrated(true);
      }
    }
    loadLedger();
  }, [db, setCurrentLedger, setIsOnboarded, setLogs, setLedgerState]);

  useEffect(() => {
    if (!isHydrated) return;
    if (isOnboarded) {
      router.replace('/(tabs)');
    } else {
      router.replace('/onboarding');
    }
  }, [isHydrated, isOnboarded]);

  useEffect(() => {
    if (!isHydrated) return;

    startSyncCoordinator();
    return () => stopSyncCoordinator();
  }, [isHydrated]);

  useEffect(() => {
    if (!isOnboarded || !currentLedger) return;

    let cancelled = false;
    const ledgerKey = currentLedger.ledger_key;

    // Trigger app startup initial background sync
    syncAll(db, ledgerKey).catch((err) => {
      if (!cancelled) console.error('Initial background sync failed:', err);
    });

    // Set up real-time websocket subscription
    const supabase = getSupabaseClient(ledgerKey);
    const syncService = new SupabaseSyncService(db, supabase);

    const unsubscribe = syncService.subscribe(ledgerKey, () => {
      if (cancelled) return;
      const logs = getUnsettledLogs(db, ledgerKey);
      setLogs(logs);
      const categories = getCategories(db, ledgerKey);
      useCategoryStore.getState().setCategories(categories);
      const ledgerState = getLedgerState(db, ledgerKey);
      setLedgerState(ledgerState);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isOnboarded, currentLedger, db, setLogs, setLedgerState]);

  if (!isHydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.onBackground} />
      </View>
    );
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sync-history" />
        <Stack.Screen name="settings" />
      </Stack>
      {keyShareOpen && <KeyShareSheet />}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    'Archivo-Narrow': ArchivoNarrow_400Regular,
    'Archivo-Narrow-Bold': ArchivoNarrow_700Bold,
    'Hanken-Grotesk': HankenGrotesk_400Regular,
    'Hanken-Grotesk-Bold': HankenGrotesk_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="half_or_full.db" onInit={async (db) => initializeDatabase(db)}>
        <ErrorBoundary>
          <AppContent />
        </ErrorBoundary>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
