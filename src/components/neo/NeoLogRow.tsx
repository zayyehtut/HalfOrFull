import React from 'react';
import { View, Text, StyleSheet, Pressable, ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { Colors } from '../../constants/colors';
import { Typography } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';
import { resolveIcon } from '../../utils/resolveIcon';
import type { Log, Category, Role } from '../../types';

interface NeoLogRowProps {
  log: Log;
  category?: Category;
  /** Role of the current user — determines paid-by-me sign and tint direction. */
  myRole: Role;
  /** Pre-computed secondary line, e.g. "PAID BY YOU · HALF" or "Jun 30 · PAID BY YOU". */
  meta: string;
  /** If provided, the row renders as a Pressable with pressed feedback. */
  onPress?: () => void;
  style?: ViewStyle;
  testID?: string;
}

/**
 * Shared expense log row used by the Home dashboard and the History screen.
 *
 * Single source of truth for icon width, padding, font sizes, and amount
 * tinting — previously hand-rolled twice with divergent dimensions
 * (icon width 64 vs 56, amount 24 vs 18, meta 12 vs 11, row height 80 vs 72).
 *
 * The caller is responsible for the surrounding list mechanics: the row
 * `key`, the optional 3px `separator` between rows, and any swipe-to-delete
 * wrapper (`Swipeable`). This primitive is just the row's visual content.
 */
export function NeoLogRow({
  log,
  category,
  myRole,
  meta,
  onPress,
  style,
  testID,
}: NeoLogRowProps) {
  const isPaidByMe = log.paid_by === myRole;
  const categoryName = (category?.name ?? 'Other').toUpperCase();
  const categoryIcon = resolveIcon(category?.icon);
  const displayAmount = log.split_type === 'half' ? log.amount / 2 : log.amount;
  const sign = isPaidByMe ? '+' : '-';
  const iconBg = isPaidByMe ? Colors.primaryContainer : Colors.surfaceContainerHighest;
  // TODO(tokenize): move these tints to Colors.statusPositiveBgTint / statusNegativeBgTint
  // in a follow-up color-token sweep (tracked separately — out of scope for the
  // typography/spacing drift fix).
  const amountBg = isPaidByMe ? 'rgba(74, 222, 128, 0.15)' : 'rgba(248, 113, 113, 0.15)';
  const amountTextColor = isPaidByMe ? Colors.statusPositiveBg : Colors.statusNegativeBg;

  const content = (
    <>
      <View style={[styles.iconContainer, { backgroundColor: iconBg }]}>
        <MaterialIcons name={categoryIcon} size={32} color={Colors.onBackground} />
      </View>

      <View style={styles.logMiddle}>
        <Text style={styles.logCategory}>{categoryName}</Text>
        <Text style={styles.logMeta}>{meta}</Text>
        {log.description ? <Text style={styles.logDesc}>{log.description}</Text> : null}
      </View>

      <View style={[styles.amountContainer, { backgroundColor: amountBg }]}>
        <Text style={[styles.logAmount, { color: amountTextColor }]} testID="log-amount">
          {`${sign}$${displayAmount.toFixed(2)}`}
        </Text>
      </View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          pressed && { backgroundColor: Colors.surfaceContainer },
          style,
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[styles.row, style]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 80,
  },
  iconContainer: {
    width: 64,
    borderRightWidth: 3,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logMiddle: {
    flex: 1,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  logCategory: {
    ...Typography.label,
    color: Colors.onBackground,
  },
  logMeta: {
    ...Typography.caption,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.xs,
  },
  logDesc: {
    ...Typography.caption,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.xs,
  },
  amountContainer: {
    paddingHorizontal: Spacing.lg,
    borderLeftWidth: 3,
    borderColor: Colors.border,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  logAmount: {
    ...Typography.title,
    textShadowColor: Colors.shadow,
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0,
  },
});
