import React, { useRef, ReactNode } from 'react';
import { Pressable, Animated, View, StyleSheet, ViewStyle } from 'react-native';
import { Colors } from '../../constants/colors';

type Variant = 'default' | 'subtle' | 'danger';

interface NeoCardProps {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  onPress?: () => void;
  variant?: Variant;
  header?: ReactNode;
  footer?: ReactNode;
}

const LAYOUT_KEYS = [
  'position', 'top', 'bottom', 'left', 'right',
  'margin', 'marginHorizontal', 'marginVertical', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight',
  'flex', 'flexGrow', 'flexShrink', 'alignSelf',
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'zIndex', 'aspectRatio', 'display'
];

const CARD_KEYS = [
  'backgroundColor', 'borderColor', 'borderWidth', 'borderRadius', 'overflow'
];

function splitCardStyles(style?: ViewStyle | ViewStyle[]) {
  if (!style) return { layoutStyle: {}, cardStyle: {}, innerStyle: {} };
  const flat = StyleSheet.flatten(style);
  const layoutStyle: any = {};
  const cardStyle: any = {};
  const innerStyle: any = {};

  for (const key in flat) {
    if (LAYOUT_KEYS.includes(key)) {
      layoutStyle[key] = (flat as any)[key];
    } else if (CARD_KEYS.includes(key)) {
      cardStyle[key] = (flat as any)[key];
    } else {
      innerStyle[key] = (flat as any)[key];
    }
  }

  return { layoutStyle, cardStyle, innerStyle };
}

function getVariantBg(variant: Variant): string {
  if (variant === 'subtle') return Colors.surfaceContainer;
  if (variant === 'danger') return Colors.errorContainer;
  return Colors.surface;
}

export function NeoCard({
  children,
  style,
  onPress,
  variant = 'default',
  header,
  footer,
}: NeoCardProps) {
  const pressAnim = useRef(new Animated.Value(0)).current;

  const handlePressIn = () => {
    if (!onPress) return;
    Animated.timing(pressAnim, {
      toValue: 1,
      duration: 80,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (!onPress) return;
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

  const { layoutStyle, cardStyle, innerStyle } = splitCardStyles(style);
  const variantBg = getVariantBg(variant);

  const cardContent = (
    <Animated.View
      style={[
        styles.card,
        { backgroundColor: variantBg, transform: [{ translateX }, { translateY }] },
        cardStyle,
      ]}
    >
      {header && <View style={styles.header}>{header}</View>}
      {onPress ? (
        <Pressable
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[styles.pressable, innerStyle]}
        >
          {children}
        </Pressable>
      ) : (
        <View style={[styles.inner, innerStyle]}>{children}</View>
      )}
      {footer && <View style={styles.footer}>{footer}</View>}
    </Animated.View>
  );

  return (
    <View style={[styles.container, layoutStyle]}>
      {/* Hard Shadow */}
      <View style={styles.shadow} />
      {cardContent}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    marginRight: 6,
    marginBottom: 6,
  },
  shadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  card: {
    borderWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 3,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surfaceContainerHighest,
  },
  pressable: {
    padding: 16,
  },
  inner: {
    padding: 16,
  },
  footer: {
    padding: 16,
    paddingTop: 12,
    borderTopWidth: 3,
    borderTopColor: Colors.border,
  },
});
