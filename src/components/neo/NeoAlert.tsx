import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

type AlertVariant = 'success' | 'warning' | 'error';

interface NeoAlertProps {
  variant: AlertVariant;
  title: string;
  description?: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onClose?: () => void;
}

function getVariantBg(variant: AlertVariant): string {
  if (variant === 'success') return Colors.statusPositiveBg;
  if (variant === 'warning') return Colors.primaryContainer;
  return Colors.statusNegativeBg;
}

export function NeoAlert({
  variant,
  title,
  description,
  icon,
  onClose,
}: NeoAlertProps) {
  const bg = getVariantBg(variant);

  return (
    <View style={styles.container}>
      <View style={styles.shadow} />
      <View style={[styles.banner, { backgroundColor: bg }]}>
        {icon && (
          <MaterialIcons
            name={icon}
            size={24}
            color={Colors.onBackground}
            style={styles.icon}
          />
        )}
        <View style={styles.body}>
          <Text style={styles.title}>{title.toUpperCase()}</Text>
          {description && <Text style={styles.description}>{description}</Text>}
        </View>
        {onClose && (
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <MaterialIcons name="close" size={20} color={Colors.onBackground} />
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
  banner: {
    borderWidth: 3,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  icon: {
    marginRight: 12,
  },
  body: {
    flex: 1,
  },
  title: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onBackground,
  },
  description: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 13,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
    marginLeft: 12,
  },
});
