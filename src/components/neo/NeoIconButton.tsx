import React from 'react';
import { Pressable, View, StyleSheet, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { useNeoPress } from './use-neo-press';

interface NeoIconButtonProps {
  iconName: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress?: () => void;
  size?: number;
  color?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
}

export function NeoIconButton({
  iconName,
  onPress,
  size = 24,
  color = Colors.onBackground,
  variant = 'secondary',
  disabled = false,
  style,
}: NeoIconButtonProps) {
  const { animatedStyle, onPressIn, onPressOut } = useNeoPress({ disabled });

  let bg: string = Colors.surface;
  if (variant === 'primary') {
    bg = Colors.primaryContainer;
  } else if (variant === 'danger') {
    bg = Colors.errorContainer;
  }

  if (disabled) {
    bg = Colors.surfaceContainer;
  }

  return (
    <View style={[styles.container, style]}>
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
          style={styles.pressable}
        >
          <MaterialIcons name={iconName} size={size} color={disabled ? Colors.outline : color} />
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
    alignSelf: 'flex-start',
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
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
