import React from 'react';
import { Text, StyleSheet, Pressable } from 'react-native';
import { Colors } from '../../constants/colors';
import { useUIStore } from '../../stores/uiStore';

interface NeoIdBadgeProps {
  shortCode?: string | null;
}

export function NeoIdBadge({ shortCode }: NeoIdBadgeProps) {
  const code = shortCode || 'NO KEY';
  const setKeyShareOpen = useUIStore((s) => s.setKeyShareOpen);

  return (
    <Pressable
      onPress={() => setKeyShareOpen(true)}
      accessibilityRole="button"
      accessibilityLabel="Share ledger key"
      accessibilityHint="Opens the key sharing panel"
      style={({ pressed }) => [
        styles.idDisplay,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={styles.idText}>ID: {code}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  idDisplay: {
    borderWidth: 3,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 2,
  },
  idText: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 12,
    color: Colors.onBackground,
  },
});
