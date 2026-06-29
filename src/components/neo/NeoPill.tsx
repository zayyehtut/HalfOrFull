import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { useNeoPress } from './use-neo-press';
import { neoBorder, neoShadowStyle } from './neoStyles';

type Variant = 'success' | 'error' | 'warning' | 'neutral';

interface NeoPillProps {
  label: string;
  variant?: Variant;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  rotate?: number;
  selectable?: boolean;
  selected?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}

export function NeoPill({
  label,
  variant = 'neutral',
  icon,
  rotate = 0,
  selectable = false,
  selected = false,
  onPress,
  style,
}: NeoPillProps) {
  const { animatedStyle, onPressIn, onPressOut } = useNeoPress();

  let bg: string = Colors.surfaceContainer;
  let textCol: string = Colors.onBackground;

  if (selectable) {
    bg = selected ? Colors.primaryContainer : Colors.surface;
    textCol = Colors.onBackground;
  } else {
    if (variant === 'success') {
      bg = Colors.statusPositive;
      textCol = Colors.surface;
    } else if (variant === 'error') {
      bg = Colors.statusNegative;
      textCol = Colors.surface;
    } else if (variant === 'warning') {
      bg = Colors.primaryContainer;
      textCol = Colors.onBackground;
    }
  }

  const rotationStyle = rotate ? { transform: [{ rotate: `${rotate}deg` }] } : {};

  const content = (
    <Animated.View style={[neoBorder, styles.pill, { backgroundColor: bg }, animatedStyle]}>
      {icon && (
        <MaterialIcons
          name={icon}
          size={14}
          color={textCol}
          style={{ marginRight: 4 }}
        />
      )}
      <Text style={[styles.text, { color: textCol }]}>
        {label.toUpperCase()}
      </Text>
    </Animated.View>
  );

  return (
    <View style={[styles.container, rotationStyle, style]}>
      <View style={[neoShadowStyle(4), styles.shadowRadius]} />

      {selectable ? (
        <Pressable
          onPress={onPress}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={styles.pressable}
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    marginRight: 4,
    marginBottom: 4,
    alignSelf: 'flex-start',
  },
  shadowRadius: {
    borderRadius: 9999,
  },
  pill: {
    borderRadius: 9999,
    paddingVertical: 4,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressable: {},
  text: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 12,
  },
});
