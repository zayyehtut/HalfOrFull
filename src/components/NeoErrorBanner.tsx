import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/colors';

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
      <View style={styles.shadow} />
      <View style={styles.card}>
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
  shadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.errorContainer,
    borderWidth: 3,
    borderColor: Colors.border,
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
