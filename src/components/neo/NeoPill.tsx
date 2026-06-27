import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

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
    <View style={[styles.pill, { backgroundColor: bg }]}>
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
    </View>
  );

  return (
    <View style={[styles.container, rotationStyle, style]}>
      {/* Hard Shadow */}
      <View style={styles.shadow} />

      {/* Pill Content */}
      {selectable ? (
        <Pressable onPress={onPress} style={styles.pressable}>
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
  shadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: -4,
    bottom: -4,
    backgroundColor: Colors.shadow,
    borderRadius: 9999,
  },
  pill: {
    borderWidth: 3,
    borderColor: Colors.border,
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
