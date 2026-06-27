import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { useLedgerStore } from '@/stores/ledgerStore';
import { useSyncStore } from '@/stores/syncStore';

import { Colors } from '@/constants/colors';
import { NeoButton, NeoCard, NeoDialog, NeoHeader, NeoIconButton, NeoPill } from '@/components/neo';
import { NeoErrorBanner } from '@/components/NeoErrorBanner';

export default function SettleScreen() {
  const insets = useSafeAreaInsets();
  const { currentLedger, netBalance, ledgerState, settleAll, undoSettle, requestSettle, cancelSettleRequest } = useLedgerStore();
  const { pendingCount } = useSyncStore();

  const [showUndo, setShowUndo] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [lastSettlementId, setLastSettlementId] = useState<string | null>(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [error, setError] = useState('');

  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressAnim = useSharedValue(1);

  // Clear timer on unmount
  useEffect(() => {
    return () => {
      if (countdownTimer.current) {
        clearInterval(countdownTimer.current);
      }
    };
  }, []);

  const executeSettlement = async () => {
    if (!currentLedger?.ledger_key) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const myRole = currentLedger.role;

      // Run settlement in SQLite via the store action
      const settlement = await settleAll(myRole);
      setLastSettlementId(settlement.id);

      // Show undo banner
      setShowUndo(true);
      setCountdown(5);
      progressAnim.value = 1;

      // Start countdown animation
      progressAnim.value = withTiming(0, { duration: 5000, easing: Easing.linear });

      // Decrement countdown number every second
      if (countdownTimer.current) clearInterval(countdownTimer.current);
      countdownTimer.current = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (countdownTimer.current) clearInterval(countdownTimer.current);
            setShowUndo(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

    } catch (error) {
      console.error(error);
      setError('FAILED TO COMPLETE SETTLEMENT');
    }
  };

  const handleSettle = () => {
    if (!currentLedger?.ledger_key) return;
    setConfirmDialogOpen(true);
  };

  const handleUndo = async () => {
    if (!lastSettlementId) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (countdownTimer.current) clearInterval(countdownTimer.current);

      // Undo settlement in SQLite via the store action
      await undoSettle(lastSettlementId);

      // Reset state
      setShowUndo(false);
      setLastSettlementId(null);
    } catch (error) {
      console.error(error);
      setError('FAILED TO UNDO SETTLEMENT');
    }
  };

  const handleRequestSettle = async () => {
    if (!currentLedger) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await requestSettle(currentLedger.role);
    } catch (error) {
      console.error(error);
      setError('FAILED TO REQUEST SETTLE');
    }
  };

  const handleCancelRequest = async () => {
    if (!currentLedger?.ledger_key) return;

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await cancelSettleRequest(currentLedger.ledger_key);
    } catch (error) {
      console.error(error);
      setError('FAILED TO CANCEL SETTLE REQUEST');
    }
  };

  const isZeroBalance = Math.abs(netBalance) < 0.005;
  const absBalance = Math.abs(netBalance);

  const tabBarHeight = 80 + insets.bottom;
  const undoBottom = tabBarHeight + 16;

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressAnim.value * 100}%`,
  }));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <NeoHeader
        title="SETTLE"
        titleSize="small"
        actions={
          <NeoIconButton iconName="settings" onPress={() => router.push('/settings')} />
        }
      />

      {/* Main Content Area */}
      <View style={[styles.content, { paddingBottom: insets.bottom + 96 }]}>
        <NeoErrorBanner
          message={error}
          onDismiss={() => setError('')}
          style={{ marginBottom: 16 }}
        />

        {/* Top Zone: Glance-only Net Balance & Sync Status */}
        <View style={styles.topZone}>
          <Pressable
            onPress={() => router.push('/sync-history')}
            style={styles.syncPillContainer}
          >
            <View style={styles.syncPillShadow} />
            <View style={[styles.syncPill, pendingCount > 0 && { backgroundColor: Colors.primaryContainer }]}>
              <MaterialIcons name="sync" size={18} color={Colors.onBackground} />
              <Text style={styles.syncPillText}>
                {pendingCount > 0 ? `SYNCING (${pendingCount})` : 'SYNCED'}
              </Text>
            </View>
          </Pressable>
          <Text style={styles.balanceLabel}>NET BALANCE</Text>
          <Text style={styles.balanceAmount}>${absBalance.toFixed(2)}</Text>
        </View>

        {/* Mid Zone: Ledger Cleared or Confirm Settlement Card */}
        <View style={styles.midZone}>
          <NeoCard
            variant="default"
            style={{
              width: '100%',
              backgroundColor: Colors.surfaceContainerLowest,
              padding: 20,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isZeroBalance ? (
              <>
                <MaterialIcons name="receipt-long" size={48} color={Colors.outline} style={styles.cardIcon} />
                <Text style={styles.cardTitle}>LEDGER CLEARED</Text>
                <Text style={styles.cardDescription}>
                  All shared expenses have been logged and queued for synchronization.
                </Text>
              </>
            ) : (
              <>
                <MaterialIcons name="payments" size={48} color={Colors.onBackground} style={styles.cardIcon} />
                <Text style={styles.cardTitle}>
                  {netBalance > 0 ? 'PARTNER OWES YOU' : 'YOU OWE PARTNER'}
                </Text>
                <Text style={styles.cardDescription}>
                  {netBalance > 0
                    ? 'Confirm settlement once you have exchanged funds outside of the app. This action will reset the running balance to $0.00.'
                    : 'Let your partner know you are ready to settle. You can cancel the request at any time.'}
                </Text>

                {netBalance > 0 && ledgerState?.settle_requested_by && (
                  <NeoPill
                    label="SETTLE REQUESTED"
                    variant="warning"
                    icon="notifications"
                    style={{ marginBottom: 16 }}
                  />
                )}

                {netBalance > 0 ? (
                  <NeoButton title="CONFIRM SETTLEMENT" onPress={handleSettle} variant="primary" fullWidth />
                ) : (
                  <NeoButton
                    title={ledgerState?.settle_requested_by === currentLedger?.role ? 'CANCEL REQUEST' : 'REQUEST SETTLE'}
                    onPress={ledgerState?.settle_requested_by === currentLedger?.role ? handleCancelRequest : handleRequestSettle}
                    variant={ledgerState?.settle_requested_by === currentLedger?.role ? 'secondary' : 'primary'}
                    fullWidth
                  />
                )}
              </>
            )}
          </NeoCard>
        </View>
      </View>

      {/* Floating Undo Pill */}
      {showUndo && (
        <View style={[styles.undoOuter, { bottom: undoBottom }]}>
          <View style={styles.undoShadow} />
          <Pressable
            onPress={handleUndo}
            style={styles.undoPill}
          >
            <Animated.View
              style={[
                styles.undoProgressFill,
                progressStyle,
              ]}
            />
            <View style={styles.undoContent}>
              <MaterialIcons name="undo" size={18} color={Colors.onBackground} />
              <Text style={styles.undoText}>
                SETTLED · TAP TO UNDO ({countdown}S)
              </Text>
            </View>
          </Pressable>
        </View>
      )}

      {/* Confirm Settlement Dialog */}
      <NeoDialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        title="CONFIRM SETTLEMENT"
        description="This will mark all unsettled expenses as settled and reset your balance to $0.00. This can be undone for 5 seconds."
        actions={[
          {
            label: 'CANCEL',
            onPress: () => setConfirmDialogOpen(false),
            variant: 'secondary',
          },
          {
            label: 'SETTLE',
            onPress: () => {
              setConfirmDialogOpen(false);
              executeSettlement();
            },
            variant: 'primary',
          },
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  topZone: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  syncPillContainer: {
    position: 'relative',
    marginRight: 4,
    marginBottom: 16,
  },
  syncPillShadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 3,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  syncPillText: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onBackground,
    letterSpacing: 0.5,
  },
  balanceLabel: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  balanceAmount: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 80,
    color: Colors.onBackground,
    letterSpacing: -2,
    textAlign: 'center',
    marginTop: 4,
  },
  midZone: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  cardIcon: {
    marginBottom: 16,
  },
  cardTitle: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    color: Colors.onBackground,
    textTransform: 'uppercase',
    textAlign: 'center',
    marginBottom: 8,
  },
  cardDescription: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 16,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 260,
  },
  undoOuter: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 56,
  },
  undoShadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  undoPill: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.primaryContainer,
    borderWidth: 3,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  undoProgressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    backgroundColor: 'rgba(28, 27, 27, 0.15)',
  },
  undoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 5,
  },
  undoText: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onBackground,
    textTransform: 'uppercase',
  },
});
