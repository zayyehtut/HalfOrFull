import React from 'react';
import { Pressable, Text, View, StyleSheet, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../constants/colors';
import { useNeoPress } from './use-neo-press';

interface NeoToggleProps {
  options: [string, string];
  selectedIndex: 0 | 1;
  onSelect: (index: 0 | 1) => void;
  style?: ViewStyle;
}

export function NeoToggle({
  options,
  selectedIndex,
  onSelect,
  style,
}: NeoToggleProps) {
  const { animatedStyle, onPressIn, onPressOut } = useNeoPress();

  return (
    <View style={[styles.container, style]}>
      {/* Hard Shadow */}
      <View style={styles.shadow} />

      {/* Toggle Border Box */}
      <Animated.View
        style={[
          styles.borderBox,
          animatedStyle,
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSelect(0);
          }}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={[
            styles.option,
            selectedIndex === 0 ? styles.selected : styles.unselected,
            styles.leftOption,
          ]}
        >
          <Text
            style={[
              styles.text,
              selectedIndex === 0 ? styles.selectedText : styles.unselectedText,
            ]}
          >
            {options[0].toUpperCase()}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSelect(1);
          }}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={[
            styles.option,
            selectedIndex === 1 ? styles.selected : styles.unselected,
          ]}
        >
          <Text
            style={[
              styles.text,
              selectedIndex === 1 ? styles.selectedText : styles.unselectedText,
            ]}
          >
            {options[1].toUpperCase()}
          </Text>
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
    alignSelf: 'stretch',
  },
  shadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  borderBox: {
    flexDirection: 'row',
    borderWidth: 3,
    borderColor: Colors.border,
    height: 52,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftOption: {
    borderRightWidth: 3,
    borderRightColor: Colors.border,
  },
  selected: {
    backgroundColor: Colors.border,
  },
  unselected: {
    backgroundColor: Colors.surfaceContainerHighest,
  },
  text: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
  },
  selectedText: {
    color: '#ffffff',
  },
  unselectedText: {
    color: Colors.onBackground,
  },
});
