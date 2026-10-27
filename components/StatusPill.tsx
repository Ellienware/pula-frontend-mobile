import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing, statusFamilies } from '../constants/theme';
import type { StatusLabel } from '../lib/statusLabels';

/** Status as text plus a symbol, never colour alone. Simulated money gets a dashed border so it can't look like real settlement. */
export function StatusPill({ status }: { status: StatusLabel }) {
  const f = statusFamilies[status.family];
  return (
    <View
      accessible
      accessibilityLabel={`${status.label}. ${status.description}`}
      style={[styles.pill, { backgroundColor: f.bg, borderColor: f.border, borderStyle: f.dashed ? 'dashed' : 'solid' }]}
    >
      <Text style={[styles.symbol, { color: f.fg }]} importantForAccessibility="no" accessibilityElementsHidden>{status.symbol}</Text>
      <Text style={[styles.label, { color: f.fg }]}>{status.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, borderWidth: 1, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: 3 },
  symbol: { fontSize: fontSize.sm, fontWeight: '700' },
  label: { fontSize: fontSize.sm, fontWeight: '600' },
});
