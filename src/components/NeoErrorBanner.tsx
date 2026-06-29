import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';
import { neoShadowStyle, neoBorder } from '@/components/neo/neoStyles';

interface NeoErrorBannerProps {
  message: string;
  onDismiss?: () => void;
  style?: ViewStyle;
}

export function NeoErrorBanner({ message, onDismiss, style }: NeoErrorBannerProps) {
  if (!message) {
    return null;
  }

  return (
    <View style={[styles.container, style]}>
      <View style={neoShadowStyle()} />
      <View style={[neoBorder, styles.card]}>
        <MaterialIcons
          name="error-outline"
          size={20}
          color={Colors.onErrorContainer}
          style={styles.icon}
        />
        <Text style={styles.text}>{message}</Text>
        {onDismiss && (
          <Pressable onPress={onDismiss} style={styles.dismiss}>
            <MaterialIcons name="close" size={20} color={Colors.onErrorContainer} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    marginRight: 6,
    marginBottom: 6,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorContainer,
    padding: 12,
  },
  icon: {
    marginRight: 10,
  },
  text: {
    flex: 1,
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onErrorContainer,
    textTransform: 'uppercase',
  },
  dismiss: {
    marginLeft: 10,
    padding: 4,
  },
});
