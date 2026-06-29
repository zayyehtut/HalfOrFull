import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView, Pressable } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLedgerStore } from '@/stores/ledgerStore';
import { insertLedger } from '@/db/queries';
import { seedDefaultCategories } from '@/db/seed';
import { Colors } from '@/constants/colors';
import { generateShortCode } from '@/utils/keyGenerator';
import { setLedgerKey } from '@/utils/storage';
import { NeoHeader, NeoButton, NeoCard, NeoInput } from '@/components/neo';
import { NeoErrorBanner } from '@/components/NeoErrorBanner';

export default function OnboardingScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { setCurrentLedger, setIsOnboarded } = useLedgerStore();

  const [ledgerName, setLedgerName] = useState('');
  const [partnerKey, setPartnerKey] = useState('');
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [error, setError] = useState('');

  // Validate UUID format
  const isValidUUID = (uuid: string) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid.trim());
  };

  const handleCreateLedger = async () => {
    if (!ledgerName.trim()) {
      Alert.alert('REQUIRED', 'PLEASE ENTER A LEDGER NAME');
      return;
    }

    try {
      const ledgerKey = Crypto.randomUUID();
      const shortCode = generateShortCode(ledgerKey);
      const newLedger = {
        id: Crypto.randomUUID(),
        ledger_key: ledgerKey,
        name: ledgerName.trim(),
        short_code: shortCode,
        role: 'owner' as const,
        created_at: new Date().toISOString(),
      };

      // 1. Write to SQLite
      insertLedger(db, newLedger);

      // 2. Seed Default Categories (deterministic IDs so both devices agree)
      await seedDefaultCategories(db, ledgerKey);

      // 3. Save to Secure Store
      await setLedgerKey(ledgerKey);

      // 4. Update Zustand Store
      setCurrentLedger(newLedger);
      setIsOnboarded(true);

      // 5. Navigate
      router.replace('/(tabs)');
    } catch (error) {
      console.error(error);
      setError('FAILED TO CREATE LEDGER. PLEASE TRY AGAIN.');
    }
  };

  const handleJoinLedger = async () => {
    if (!ledgerName.trim()) {
      Alert.alert('REQUIRED', 'PLEASE ENTER A LEDGER NAME');
      return;
    }
    if (!partnerKey.trim() || !isValidUUID(partnerKey)) {
      Alert.alert('INVALID KEY', 'PLEASE PASTE A VALID PARTNER LEDGER KEY (UUID)');
      return;
    }

    try {
      const cleanKey = partnerKey.trim();
      const shortCode = generateShortCode(cleanKey);
      const newLedger = {
        id: Crypto.randomUUID(),
        ledger_key: cleanKey,
        name: ledgerName.trim(),
        short_code: shortCode,
        role: 'member' as const,
        created_at: new Date().toISOString(),
      };

      // 1. Write to SQLite
      insertLedger(db, newLedger);

      // 2. Seed Default Categories (deterministic IDs so both devices agree)
      await seedDefaultCategories(db, cleanKey);

      // 3. Save to Secure Store
      await setLedgerKey(cleanKey);

      // 4. Update Zustand Store
      setCurrentLedger(newLedger);
      setIsOnboarded(true);

      // 5. Navigate
      router.replace('/(tabs)');
    } catch (error) {
      console.error(error);
      setError('FAILED TO JOIN LEDGER. PLEASE TRY AGAIN.');
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <NeoHeader title="HALF OR FULL" titleSize="large" showIdBadge={false} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <NeoErrorBanner
          message={error}
          onDismiss={() => setError('')}
          style={{ marginBottom: 16, width: '100%', maxWidth: 400 }}
        />

        {/* Input Identifier */}
        <View style={styles.inputGroup}>
          <NeoInput
            label="CHOOSE AN IDENTIFIER NAME"
            icon="badge"
            value={ledgerName}
            onChangeText={setLedgerName}
            placeholder="e.g. SummerTrip24 or ApartmentLedger"
            autoCapitalize="words"
            containerStyle={{ marginBottom: 0 }}
          />
        </View>

        {!showJoinInput ? (
          /* Main Creation Panel */
          <View style={styles.optionsList}>
            {/* Action Card 1: Create New Ledger */}
            <NeoCard
              onPress={handleCreateLedger}
              style={{
                backgroundColor: Colors.primaryContainer,
                paddingVertical: 12,
                paddingHorizontal: 20,
              }}
            >
              <View style={styles.optionRow}>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionTitle}>CREATE NEW LEDGER</Text>
                  <Text style={styles.optionSubtitle}>
                    Start a fresh ledger and generate a brand new link code.
                  </Text>
                </View>
                <MaterialIcons name="add-circle" size={24} color={Colors.onBackground} />
              </View>
            </NeoCard>

            {/* Action Card 2: Join Existing Ledger */}
            <NeoCard
              onPress={() => setShowJoinInput(true)}
              style={{
                backgroundColor: Colors.primaryContainer,
                paddingVertical: 12,
                paddingHorizontal: 20,
              }}
            >
              <View style={styles.optionRow}>
                <View style={styles.optionTextCol}>
                  <Text style={styles.optionTitle}>JOIN PARTNER&apos;S LEDGER</Text>
                  <Text style={styles.optionSubtitle}>
                    Use an existing ledger key to sync with your partner&apos;s ledger.
                  </Text>
                </View>
                <MaterialIcons name="arrow-forward" size={24} color={Colors.onBackground} />
              </View>
            </NeoCard>
          </View>
        ) : (
          /* Join Key Pasting View */
          <View style={styles.joinContainer}>
            <NeoInput
              label="PASTE PARTNER LEDGER KEY"
              icon="vpn_key"
              value={partnerKey}
              onChangeText={setPartnerKey}
              placeholder="Paste UUID key here"
              autoCapitalize="none"
              containerStyle={{ marginBottom: 0 }}
            />

            {/* Action Buttons inside Join Input */}
            <View style={styles.joinActionRow}>
              <View style={{ flex: 1 }}>
                <NeoButton
                  title="JOIN LEDGER"
                  variant="primary"
                  fullWidth
                  icon="arrow-forward"
                  onPress={handleJoinLedger}
                />
              </View>

              <Pressable
                onPress={() => {
                  setShowJoinInput(false);
                  setPartnerKey('');
                }}
                style={styles.cancelLink}
              >
                <Text style={styles.cancelText}>CANCEL</Text>
              </Pressable>
            </View>
          </View>
        )}

        <Pressable
          onPress={() => {
            Alert.alert(
              'LEDGER KEYS',
              'Ledger Keys are secure, unique UUIDs that pair your app with your partner\'s device.\n\nKeep your key private. To link devices, one user generates a key and the other joins using that key.'
            );
          }}
          style={styles.footerHelp}
        >
          <Text style={styles.helpText}>How do Ledger Keys work?</Text>
        </Pressable>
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
    paddingTop: 32,
    paddingBottom: 40,
    alignItems: 'center',
  },
  inputGroup: {
    width: '100%',
    maxWidth: 400,
    marginBottom: 20,
  },
  optionsList: {
    width: '100%',
    maxWidth: 400,
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  optionTextCol: {
    flex: 1,
    marginRight: 12,
  },
  optionTitle: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 18,
    color: Colors.onBackground,
    letterSpacing: 0.5,
  },
  optionSubtitle: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginTop: 4,
  },
  joinContainer: {
    width: '100%',
    maxWidth: 400,
    gap: 12,
  },
  joinActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 12,
  },
  cancelLink: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  cancelText: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    textDecorationLine: 'underline',
  },
  footerHelp: {
    marginTop: 32,
  },
  helpText: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    textDecorationLine: 'underline',
  },
});
