// PROTOTYPE — throwaway tab-bar exploration
// Route: /prototype-tabs
// Question: does the lighter, typography-only tab bar (Option A) feel right?

import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';

// Toggle between 'current' and 'optionA'
export default function PrototypeTabs() {
  const [variant, setVariant] = useState<'current' | 'optionA'>('current');
  const [active, setActive] = useState<'home' | 'settle'>('home');

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>TAB BAR PROTOTYPE</Text>
        <Text style={styles.body}>Tap the toggle to compare.</Text>

        <Pressable
          onPress={() => setVariant((v) => (v === 'current' ? 'optionA' : 'current'))}
          style={styles.toggle}
        >
          <Text style={styles.toggleLabel}>
            SHOWING: {variant === 'current' ? 'CURRENT' : 'OPTION A'}
          </Text>
        </Pressable>
      </View>

      {variant === 'current' ? (
        <CurrentTabBar active={active} onPress={setActive} />
      ) : (
        <OptionATabBar active={active} onPress={setActive} />
      )}
    </View>
  );
}

function CurrentTabBar({
  active,
  onPress,
}: {
  active: 'home' | 'settle';
  onPress: (tab: 'home' | 'settle') => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[currentStyles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <Pressable onPress={() => onPress('home')} style={currentStyles.tab}>
        <Text style={currentStyles.icon}>🏠</Text>
        <Text style={[currentStyles.label, active === 'home' && currentStyles.activeLabel]}>
          HOME
        </Text>
        {active === 'home' && <View style={currentStyles.indicator} />}
      </Pressable>

      <Pressable onPress={() => onPress('settle')} style={currentStyles.tab}>
        <Text style={currentStyles.icon}>💵</Text>
        <Text style={[currentStyles.label, active === 'settle' && currentStyles.activeLabel]}>
          SETTLE
        </Text>
        {active === 'settle' && <View style={currentStyles.indicator} />}
      </Pressable>
    </View>
  );
}

function OptionATabBar({
  active,
  onPress,
}: {
  active: 'home' | 'settle';
  onPress: (tab: 'home' | 'settle') => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[optionAStyles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <Pressable onPress={() => onPress('home')} style={optionAStyles.tab}>
        <View style={[optionAStyles.pill, active === 'home' && optionAStyles.activePill]}>
          <Text style={[optionAStyles.label, active === 'home' && optionAStyles.activeLabel]}>
            HOME
          </Text>
        </View>
      </Pressable>

      <Pressable onPress={() => onPress('settle')} style={optionAStyles.tab}>
        <View style={[optionAStyles.pill, active === 'settle' && optionAStyles.activePill]}>
          <Text style={[optionAStyles.label, active === 'settle' && optionAStyles.activeLabel]}>
            SETTLE
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontFamily: 'Archivo-Narrow-Bold', fontSize: 28, color: Colors.onBackground },
  body: { fontFamily: 'Hanken-Grotesk', fontSize: 16, color: Colors.onSurfaceVariant, marginTop: 8 },
  toggle: {
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.primaryContainer,
  },
  toggleLabel: { fontFamily: 'Archivo-Narrow-Bold', fontSize: 14, color: Colors.border },
});

const currentStyles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderTopWidth: 3,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 10,
  },
  tab: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  icon: { fontSize: 26, marginBottom: 2 },
  label: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 12,
    color: Colors.outline,
    letterSpacing: 0.5,
  },
  activeLabel: { color: Colors.onBackground },
  indicator: {
    position: 'absolute',
    bottom: 2,
    width: 24,
    height: 3,
    backgroundColor: Colors.primaryContainer,
  },
});

const optionAStyles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderTopWidth: 2, // lighter black bar
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6, // less top padding
  },
  tab: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' }, // shorter bar
  pill: {
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderWidth: 3,
    borderColor: 'transparent', // invisible border to keep size stable
  },
  activePill: {
    backgroundColor: Colors.primaryContainer,
    borderColor: Colors.border,
  },
  label: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 16,
    color: Colors.outline,
    letterSpacing: 0.5,
  },
  activeLabel: { color: Colors.onBackground },
});
