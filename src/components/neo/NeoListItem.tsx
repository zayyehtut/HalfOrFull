import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

interface NeoListItemProps {
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
}

export function NeoListItem({
  icon,
  title,
  subtitle,
  trailing,
  onPress,
  style,
}: NeoListItemProps) {
  const content = (
    <>
      {icon && (
        <MaterialIcons
          name={icon}
          size={24}
          color={Colors.onSurfaceVariant}
          style={styles.icon}
        />
      )}
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {trailing && <View style={styles.trailing}>{trailing}</View>}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          style,
          pressed && { transform: [{ translateX: 2 }, { translateY: 2 }] },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={[styles.row, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 3,
    borderBottomColor: Colors.border,
  },
  icon: {
    marginRight: 12,
  },
  body: {
    flex: 1,
  },
  title: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 16,
    color: Colors.onBackground,
  },
  subtitle: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 14,
    color: Colors.outline,
    marginTop: 2,
  },
  trailing: {
    marginLeft: 12,
  },
});
