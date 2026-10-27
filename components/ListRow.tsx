import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing, touch } from '../constants/theme';
import { Icon, type IconName } from './Icon';

/**
 * The one list/menu row used across My PULA, Savings, Market and settings screens. Meets the minimum touch target, announces
 * itself as a button with its subtitle, and explains WHY it is unavailable instead of silently doing nothing.
 */
export function ListRow({
  icon,
  title,
  subtitle,
  onPress,
  right,
  badge,
  unavailableReason,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  /** Small count/label shown before the chevron (e.g. unread notifications). */
  badge?: string | number | null;
  /** When set the row is disabled and this text is shown and announced. */
  unavailableReason?: string;
}) {
  const disabled = Boolean(unavailableReason) || !onPress;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ disabled }}
      accessibilityLabel={[title, subtitle, unavailableReason, badge ? `${badge} new` : null].filter(Boolean).join('. ')}
      style={({ pressed }) => [styles.row, pressed && !disabled && styles.pressed, unavailableReason ? styles.unavailable : null]}
    >
      {icon ? (
        <View style={styles.iconWrap}>
          <Icon name={icon} size={20} color={unavailableReason ? colors.muted : colors.ink} />
        </View>
      ) : null}
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {unavailableReason ? <Text style={styles.sub}>{unavailableReason}</Text> : subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      {right}
      {onPress && !unavailableReason ? <Icon name="chevronRight" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: touch.min + 8,
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[4],
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pressed: { backgroundColor: colors.cardSunken },
  unavailable: { opacity: 0.85 },
  iconWrap: { width: 36, height: 36, borderRadius: radius.full, backgroundColor: colors.cardSunken, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  title: { fontSize: fontSize.md, fontWeight: '600', color: colors.ink },
  sub: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.dangerStrong, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700' },
});
