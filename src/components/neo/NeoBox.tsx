import React, { ReactNode } from 'react';
import { View, Pressable, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { Colors } from '../../constants/colors';
import { useNeoPress } from './use-neo-press';
import { neoBorder, neoShadowStyle } from './neoStyles';

interface NeoBoxProps {
  children: ReactNode;
  style?: ViewStyle;
  innerStyle?: ViewStyle;
  backgroundColor?: string;
  shadow?: boolean;
  pressable?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  shadowOffset?: number;
}

export function NeoBox({
  children,
  style,
  innerStyle,
  backgroundColor = Colors.surface,
  shadow = true,
  pressable = false,
  onPress,
  disabled = false,
  shadowOffset = 6,
}: NeoBoxProps) {
  const { animatedStyle, onPressIn, onPressOut } = useNeoPress({ disabled });

  const shadowEl = shadow ? <View style={neoShadowStyle(shadowOffset)} /> : null;

  if (pressable && onPress) {
    return (
      <View style={style}>
        <View style={{ position: 'relative' }}>
          {shadowEl}
          <Animated.View style={[neoBorder, { backgroundColor }, animatedStyle, innerStyle]}>
            <Pressable
              onPress={onPress}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
              disabled={disabled}
              style={{ width: '100%', height: '100%' }}
            >
              {children}
            </Pressable>
          </Animated.View>
        </View>
      </View>
    );
  }

  return (
    <View style={style}>
      <View style={{ position: 'relative' }}>
        {shadowEl}
        <View style={[neoBorder, { backgroundColor }, innerStyle]}>{children}</View>
      </View>
    </View>
  );
}
