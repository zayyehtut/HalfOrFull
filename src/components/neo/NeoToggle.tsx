import React, { useRef } from 'react';
import { Pressable, Text, Animated, View, StyleSheet, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../constants/colors';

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
  const pressAnim = useRef(new Animated.Value(0)).current;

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

  return (
    <View style={[styles.container, style]}>
      {/* Hard Shadow */}
      <View style={styles.shadow} />

      {/* Toggle Border Box */}
      <Animated.View
        style={[
          styles.borderBox,
          {
            transform: [{ translateX }, { translateY }],
          },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSelect(0);
          }}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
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
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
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
