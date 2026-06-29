import React, { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, interpolateColor } from 'react-native-reanimated';
import { Tabs } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { Colors } from '@/constants/colors';
import { useUIStore } from '@/stores/uiStore';
import { useLedgerStore } from '@/stores/ledgerStore';
import AddExpenseSheet from '@/components/AddExpenseSheet';
import { useNeoPress } from '@/components/neo/use-neo-press';
import { neoBorder } from '@/components/neo/neoStyles';

const FAB_SIZE = 56;
const SHADOW_OFFSET = 4;

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const ledgerState = useLedgerStore((s) => s.ledgerState);
  const hasSettleRequest = ledgerState?.settle_requested_by != null;

  const indexRoute = state.routes.find((r: any) => r.name === 'index');
  const settleRoute = state.routes.find((r: any) => r.name === 'settle');
  const indexRouteIdx = state.routes.findIndex((r: any) => r.name === 'index');
  const settleRouteIdx = state.routes.findIndex((r: any) => r.name === 'settle');

  const handleNavPress = (route: any, isFocused: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  const isHomeFocused = state.index === indexRouteIdx;
  const isSettleFocused = state.index === settleRouteIdx;

  return (
    <View style={[styles.barContainer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {/* Home Tab */}
      {indexRoute && (
        <Pressable
          onPress={() => handleNavPress(indexRoute, isHomeFocused)}
          style={styles.tabItem}
        >
          <View style={[styles.tabPill, isHomeFocused && styles.tabPillActive]}>
            <Text
              style={[
                styles.tabLabel,
                { color: isHomeFocused ? Colors.onBackground : Colors.outline },
              ]}
            >
              HOME
            </Text>
          </View>
        </Pressable>
      )}

      {/* FAB Spacer Placeholder */}
      <View style={styles.fabSpacer} pointerEvents="none" />

      {/* Settle Tab */}
      {settleRoute && (
        <Pressable
          onPress={() => handleNavPress(settleRoute, isSettleFocused)}
          style={styles.tabItem}
        >
          <View style={[styles.tabPill, isSettleFocused && styles.tabPillActive]}>
            <Text
              style={[
                styles.tabLabel,
                { color: isSettleFocused ? Colors.onBackground : Colors.outline },
              ]}
            >
              SETTLE
            </Text>
            {hasSettleRequest && <View style={styles.requestDot} />}
          </View>
        </Pressable>
      )}
    </View>
  );
}

function FloatingFAB() {
  const insets = useSafeAreaInsets();
  const addSheetOpen = useUIStore((s) => s.addSheetOpen);
  const setAddSheetOpen = useUIStore((s) => s.setAddSheetOpen);
  const { animatedStyle, onPressIn, onPressOut } = useNeoPress();

  const isOpen = useSharedValue(0);

  useEffect(() => {
    isOpen.value = withTiming(addSheetOpen ? 1 : 0, { duration: 200 });
  }, [addSheetOpen, isOpen]);

  const fabColorStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      isOpen.value,
      [0, 1],
      [Colors.primaryContainer, Colors.border],
    ),
  }));

  const iconAddStyle = useAnimatedStyle(() => ({
    opacity: 1 - isOpen.value,
  }));

  const iconCloseStyle = useAnimatedStyle(() => ({
    opacity: isOpen.value,
  }));

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setAddSheetOpen(!addSheetOpen);
  };

  const bottomPosition = Math.max(insets.bottom, 10) + 8;

  return (
    <View style={[styles.fabWrapper, { bottom: bottomPosition }]} pointerEvents="box-none">
      <View style={styles.fabShadow} />
      <Animated.View
        style={[
          neoBorder,
          styles.fab,
          fabColorStyle,
          animatedStyle,
        ]}
      >
        <Pressable
          onPress={handlePress}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={styles.fabPressable}
          accessibilityLabel={addSheetOpen ? 'CLOSE' : 'ADD EXPENSE'}
          accessibilityRole="button"
        >
          <View style={styles.iconStack}>
            <Animated.View style={[styles.iconAbsolute, iconAddStyle]}>
              <MaterialIcons name="add" size={32} color={Colors.border} />
            </Animated.View>
            <Animated.View style={[styles.iconAbsolute, iconCloseStyle]}>
              <MaterialIcons name="close" size={32} color={Colors.primaryContainer} />
            </Animated.View>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

export default function TabsLayout() {
  const addSheetOpen = useUIStore((s) => s.addSheetOpen);

  return (
    <>
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="index" options={{ title: 'HOME' }} />
        <Tabs.Screen name="settle" options={{ title: 'SETTLE' }} />
      </Tabs>
      {addSheetOpen && <AddExpenseSheet />}
      <FloatingFAB />
    </>
  );
}

const styles = StyleSheet.create({
  barContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.background,
    borderTopWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  tabItem: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabPill: {
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  tabPillActive: {
    backgroundColor: Colors.primaryContainer,
    borderColor: Colors.border,
  },
  tabLabel: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  requestDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primaryContainer,
    borderWidth: 2,
    borderColor: Colors.border,
  },
  fabSpacer: {
    width: FAB_SIZE + SHADOW_OFFSET,
  },
  fabWrapper: {
    position: 'absolute',
    left: '50%',
    marginLeft: -(FAB_SIZE + SHADOW_OFFSET) / 2,
    width: FAB_SIZE + SHADOW_OFFSET,
    height: FAB_SIZE + SHADOW_OFFSET,
    zIndex: 200,
  },
  fabShadow: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: FAB_SIZE,
    height: FAB_SIZE,
    backgroundColor: Colors.shadow,
  },
  fab: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: FAB_SIZE,
    height: FAB_SIZE,
    backgroundColor: Colors.primaryContainer,
  },
  fabPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconStack: {
    width: 32,
    height: 32,
  },
  iconAbsolute: {
    position: 'absolute',
  },
});
