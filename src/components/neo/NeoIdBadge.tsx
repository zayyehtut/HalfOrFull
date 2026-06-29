import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { Colors } from '../../constants/colors';
import { useUIStore } from '../../stores/uiStore';
import { useNeoPress } from './use-neo-press';
import { neoBorder, neoShadowStyle } from './neoStyles';

interface NeoIdBadgeProps {
  shortCode?: string | null;
}

export function NeoIdBadge({ shortCode }: NeoIdBadgeProps) {
  const code = shortCode || 'NO KEY';
  const setKeyShareOpen = useUIStore((s) => s.setKeyShareOpen);
  const { animatedStyle, onPressIn, onPressOut } = useNeoPress();

  return (
    <View style={styles.container}>
      <View style={neoShadowStyle()} />
      <Animated.View style={[neoBorder, styles.idDisplay, animatedStyle]}>
        <Pressable
          onPress={() => setKeyShareOpen(true)}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          accessibilityRole="button"
          accessibilityLabel="Share ledger key"
          accessibilityHint="Opens the key sharing panel"
          style={styles.pressable}
        >
          <Text style={styles.idText}>ID: {code}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    marginRight: 6,
    marginBottom: 6,
  },
  idDisplay: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: Colors.surfaceContainerHighest,
  },
  pressable: {
    width: '100%',
    height: '100%',
  },
  idText: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 12,
    color: Colors.onBackground,
  },
});
