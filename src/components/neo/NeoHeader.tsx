import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { NeoIconButton } from './NeoIconButton';
import { NeoIdBadge } from './NeoIdBadge';

interface NeoHeaderProps {
  title: string;
  showIdBadge?: boolean;
  shortCode?: string | null;
  backAction?: () => void;
  actions?: React.ReactNode;
  titleSize?: 'display' | 'large' | 'small';
}

export function NeoHeader({
  title,
  showIdBadge = false,
  shortCode,
  backAction,
  actions,
  titleSize = 'small',
}: NeoHeaderProps) {
  const titleStyle =
    titleSize === 'display' ? styles.titleDisplay
    : titleSize === 'large' ? styles.titleLarge
    : styles.titleSmall;

  return (
    <View style={styles.headerOuter}>
      <View style={styles.headerShadow} />
      <View style={styles.header}>
        {backAction && (
          <NeoIconButton
            iconName="arrow-back"
            variant="primary"
            onPress={backAction}
            style={styles.backBtn}
          />
        )}
        <Text style={titleStyle}>{title.toUpperCase()}</Text>
        {showIdBadge && <NeoIdBadge shortCode={shortCode} />}
        {actions && <View style={styles.actions}>{actions}</View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerOuter: {
    position: 'relative',
    marginRight: 6,
    marginBottom: 6,
    zIndex: 10,
  },
  headerShadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: Colors.background,
    borderWidth: 3,
    borderColor: Colors.border,
  },
  backBtn: {
    marginRight: 0,
    marginBottom: 0,
  },
  titleLarge: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 28,
    color: Colors.onBackground,
    letterSpacing: -1,
  },
  titleDisplay: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 48,
    color: Colors.onBackground,
    letterSpacing: -2,
  },
  titleSmall: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    color: Colors.onBackground,
    letterSpacing: -0.5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: -6,
  },
});
