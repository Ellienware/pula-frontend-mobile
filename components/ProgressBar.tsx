import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';

export function ProgressBar({ percent, tone = 'gold' }: { percent: number; tone?: 'gold' | 'teal' | 'success' }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const fillColor = tone === 'teal' ? colors.teal : tone === 'success' ? colors.success : colors.gold;

  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${clamped}%`, backgroundColor: fillColor }]} />
    </View>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statValueRow}>{typeof value === 'string' ? <Text style={styles.statValue}>{value}</Text> : value}</View>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
  },
  statCard: {
    backgroundColor: colors.cardSunken,
    borderRadius: radius.md,
    padding: spacing[3],
    flex: 1,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: colors.muted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statValueRow: {
    marginTop: spacing[1],
  },
  statValue: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
  },
  statHint: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
});
