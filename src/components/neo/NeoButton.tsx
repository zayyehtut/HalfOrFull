import React from 'react';
import { Pressable, Text, View, StyleSheet, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { useNeoPress } from './use-neo-press';

type Variant = 'primary' | 'secondary' | 'neutral' | 'reverse' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface NeoButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  style?: ViewStyle;
}

const SIZE_CONFIG: Record<Size, { pv: number; ph: number; fs: number; iconSize: number; gap: number }> = {
  sm: { pv: 10, ph: 16, fs: 14, iconSize: 16, gap: 6 },
  md: { pv: 14, ph: 24, fs: 18, iconSize: 20, gap: 8 },
  lg: { pv: 18, ph: 32, fs: 22, iconSize: 24, gap: 10 },
};

export function NeoButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  fullWidth = false,
  icon,
  style,
}: NeoButtonProps) {
  const { animatedStyle, onPressIn, onPressOut } = useNeoPress({ disabled });

  let bg: string = Colors.primaryContainer;
  let textCol: string = Colors.onBackground;

  if (variant === 'secondary') {
    bg = Colors.surface;
    textCol = Colors.onBackground;
  } else if (variant === 'neutral') {
    bg = Colors.surfaceContainerHighest;
    textCol = Colors.onBackground;
  } else if (variant === 'reverse') {
    bg = Colors.border;
    textCol = Colors.surface;
  } else if (variant === 'danger') {
    bg = Colors.errorContainer;
    textCol = Colors.onErrorContainer;
  }

  if (disabled) {
    bg = Colors.surfaceContainer;
    textCol = Colors.outline;
  }

  const cfg = SIZE_CONFIG[size];

  return (
    <View style={[styles.container, fullWidth && styles.fullWidth, style]}>
      {/* Hard Shadow */}
      <View style={[styles.shadow, disabled && styles.disabledShadow]} />

      {/* Button Content */}
      <Animated.View
        style={[
          styles.button,
          {
            backgroundColor: bg,
          },
          animatedStyle,
        ]}
      >
        <Pressable
          onPress={disabled ? undefined : onPress}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          disabled={disabled}
          style={[styles.pressable, { paddingVertical: cfg.pv, paddingHorizontal: cfg.ph }]}
        >
          {icon && (
            <MaterialIcons
              name={icon}
              size={cfg.iconSize}
              color={disabled ? Colors.outline : textCol}
              style={{ marginRight: cfg.gap }}
            />
          )}
          <Text style={[styles.text, { color: textCol, fontSize: cfg.fs }]}>
            {title.toUpperCase()}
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
  },
  fullWidth: {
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
  disabledShadow: {
    backgroundColor: Colors.outlineVariant,
  },
  button: {
    borderWidth: 3,
    borderColor: Colors.border,
  },
  pressable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: 'Archivo-Narrow-Bold',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
});
