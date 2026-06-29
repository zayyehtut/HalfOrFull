import React from 'react';
import { Pressable, View, StyleSheet, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';
import { useNeoPress } from './use-neo-press';
import { neoBorder, neoShadowStyle } from './neoStyles';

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
      <View style={[neoShadowStyle(), disabled && styles.disabledShadow]} />

      <Animated.View
        style={[
          neoBorder,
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
  disabledShadow: {
    backgroundColor: Colors.outlineVariant,
  },
  pressable: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
