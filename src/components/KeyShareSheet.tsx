import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  Animated,
  Dimensions,
  Share,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLedgerStore } from '@/stores/ledgerStore';
import { useUIStore } from '@/stores/uiStore';
import { Colors } from '@/constants/colors';
import { NeoButton } from '@/components/neo';
import { NeoErrorBanner } from '@/components/NeoErrorBanner';

const SCREEN_HEIGHT = Dimensions.get('window').height;

export default function KeyShareSheet() {
  const insets = useSafeAreaInsets();
  const currentLedger = useLedgerStore((s) => s.currentLedger);
  const setKeyShareOpen = useUIStore((s) => s.setKeyShareOpen);
  const [error, setError] = useState('');
  const [slideAnim] = useState(() => new Animated.Value(SCREEN_HEIGHT));

  // Slide-up animation on mount
  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [slideAnim]);

  const close = () => setKeyShareOpen(false);

  const fullKey = currentLedger?.ledger_key ?? '';
  const ledgerName = currentLedger?.name ?? '';

  const handleCopyKey = async () => {
    try {
      await Clipboard.setStringAsync(fullKey);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Alert.alert('KEY COPIED');
    } catch (error) {
      console.error('Clipboard copy failed:', error);
      setError('FAILED TO COPY KEY.');
    }
  };

  const handleShareKey = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await Share.share({ message: fullKey });
    } catch (error) {
      console.error('Share failed:', error);
    }
  };

  return (
    <View style={[styles.overlay, { bottom: insets.bottom }]}>
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={close} />

      {/* Bottom sheet */}
      <Animated.View
        style={[
          styles.sheet,
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        <View style={styles.dragHandle} />
        <Text style={styles.title}>SHARE LEDGER KEY</Text>
        <Text style={styles.ledgerName}>{ledgerName}</Text>

        <NeoErrorBanner
          message={error}
          onDismiss={() => setError('')}
          style={{ marginBottom: 16 }}
        />

        <View style={styles.keyBox}>
          <Text style={styles.keyText} selectable>
            {fullKey}
          </Text>
        </View>

        <View style={styles.actions}>
          <NeoButton title="COPY KEY" onPress={handleCopyKey} variant="primary" fullWidth />
          <NeoButton title="SHARE KEY" onPress={handleShareKey} variant="secondary" fullWidth />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
    backgroundColor: Colors.surfaceContainerLowest,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderTopWidth: 3,
    borderColor: Colors.border,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    alignSelf: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    color: Colors.onBackground,
    textAlign: 'center',
    marginBottom: 8,
  },
  ledgerName: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 16,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: 16,
  },
  keyBox: {
    borderWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceContainerHighest,
    padding: 16,
    marginBottom: 20,
  },
  keyText: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 14,
    color: Colors.onBackground,
    letterSpacing: 1,
  },
  actions: {
    gap: 12,
  },
});
