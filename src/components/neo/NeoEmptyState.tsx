import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

interface NeoEmptyStateProps {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  subtitle?: string;
}

export function NeoEmptyState({ icon, title, subtitle }: NeoEmptyStateProps) {
  return (
    <View style={styles.container}>
      <MaterialIcons name={icon} size={48} color={Colors.outline} />
      <Text style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  title: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 18,
    color: Colors.onSurfaceVariant,
    marginTop: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 14,
    color: Colors.outline,
    marginTop: 4,
    textAlign: 'center',
  },
});
