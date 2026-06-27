import React, { useRef } from 'react';
import { View, Text, Pressable, Animated, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { Colors } from '@/constants/colors';
import { useUIStore } from '@/stores/uiStore';
import AddExpenseSheet from '@/components/AddExpenseSheet';

const FAB_SIZE = 56;
const SHADOW_OFFSET = 4;

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();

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
          <MaterialIcons
            name="home"
            size={26}
            color={isHomeFocused ? Colors.onBackground : Colors.outline}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: isHomeFocused ? Colors.onBackground : Colors.outline },
            ]}
          >
            HOME
          </Text>
          {isHomeFocused && <View style={styles.activeIndicator} />}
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
          <MaterialIcons
            name="payments"
            size={26}
            color={isSettleFocused ? Colors.onBackground : Colors.outline}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: isSettleFocused ? Colors.onBackground : Colors.outline },
            ]}
          >
            SETTLE
          </Text>
          {isSettleFocused && <View style={styles.activeIndicator} />}
        </Pressable>
      )}
    </View>
  );
}

function FloatingFAB() {
  const insets = useSafeAreaInsets();
  const addSheetOpen = useUIStore((s) => s.addSheetOpen);
  const setAddSheetOpen = useUIStore((s) => s.setAddSheetOpen);
  const pressAnim = useRef(new Animated.Value(0)).current;

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setAddSheetOpen(!addSheetOpen);
  };

  const handlePressIn = () => {
    Animated.timing(pressAnim, {
      toValue: 1,
      duration: 80,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(pressAnim, {
      toValue: 0,
      duration: 80,
      useNativeDriver: true,
    }).start();
  };

  const translateX = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 2],
  });
  const translateY = pressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 2],
  });

  const bottomPosition = Math.max(insets.bottom, 10) + 12;

  return (
    <View style={[styles.fabWrapper, { bottom: bottomPosition }]} pointerEvents="box-none">
      <View style={styles.fabShadow} />
      <Animated.View
        style={[
          styles.fab,
          addSheetOpen && styles.fabOpen,
          { transform: [{ translateX }, { translateY }] },
        ]}
      >
        <Pressable
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={styles.fabPressable}
          accessibilityLabel={addSheetOpen ? 'CLOSE' : 'ADD EXPENSE'}
          accessibilityRole="button"
        >
          <MaterialIcons
            name={addSheetOpen ? 'close' : 'add'}
            size={32}
            color={addSheetOpen ? Colors.primaryContainer : Colors.border}
          />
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
    borderTopWidth: 3,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  tabItem: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabLabel: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 12,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 2,
    width: 24,
    height: 3,
    backgroundColor: Colors.primaryContainer,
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
    borderWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.primaryContainer,
  },
  fabOpen: {
    backgroundColor: Colors.border,
  },
  fabPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
