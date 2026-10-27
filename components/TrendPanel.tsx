import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { trendApi } from '../services/fundingApi';

/** Weekly/monthly cash-flow trend. Numbers come from the backend; this only draws them. */
export function TrendPanel() {
  const [g, setG] = useState<'month' | 'week'>('month');
  const q = useQuery({ queryKey: ['cashflow-trend', g], queryFn: () => trendApi.get(g) });
  const pts = q.data ?? [];
  if (q.isError || pts.length < 2) return null;
  const max = Math.max(1, ...pts.flatMap((p) => [p.totalIncome, p.totalExpenses]));
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const change = last.netCashMovement - prev.netCashMovement;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Trend</Text>
        <View style={{ flexDirection: 'row', gap: spacing[2] }}>
          {(['month', 'week'] as const).map((x) => (
            <Pressable accessibilityRole="button" key={x} onPress={() => setG(x)} style={[styles.pill, g === x && styles.pillOn]}>
              <Text style={[styles.pillText, g === x && { color: colors.card }]}>{x === 'month' ? 'Monthly' : 'Weekly'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.bars} accessibilityLabel="Income and expenses by period">
        {pts.map((p) => (
          <View key={p.periodFrom} style={styles.pair}>
            <View style={[styles.bar, { height: `${(p.totalIncome / max) * 100}%`, backgroundColor: colors.success }]} />
            <View style={[styles.bar, { height: `${(p.totalExpenses / max) * 100}%`, backgroundColor: colors.muted2 }]} />
          </View>
        ))}
      </View>
      <Text style={styles.muted}>Green = money in · Grey = money out</Text>
      <Text style={styles.body}>
        Net cash movement this {g}: R{last.netCashMovement.toFixed(2)}, {change >= 0 ? 'up' : 'down'} R{Math.abs(change).toFixed(2)} from the previous {g}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  pill: { paddingHorizontal: spacing[3], paddingVertical: spacing[1], borderRadius: radius.full, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.ink },
  pillText: { fontSize: fontSize.xs, color: colors.ink, fontWeight: '600' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing[2], height: 110 },
  pair: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: '100%' },
  bar: { flex: 1, minHeight: 2 },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  body: { fontSize: fontSize.sm, color: colors.ink },
});
