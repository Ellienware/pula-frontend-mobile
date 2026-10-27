import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../constants/theme';
import { orderStatusBreakdown } from '../lib/orderStatusView';
import { Card } from './Card';
import { StatusPill } from './StatusPill';

/** Payment, order and refund shown as separate facts, so one word never stands for all three. */
export function OrderStatusBlocks({ status }: { status: string }) {
  const b = orderStatusBreakdown(status);
  const rows: { title: string; pill: React.ReactNode }[] = [];
  if (b.payment) rows.push({ title: 'Payment', pill: <StatusPill status={b.payment} /> });
  rows.push({ title: 'Order', pill: <StatusPill status={b.order} /> });
  if (b.refund) rows.push({ title: 'Refund', pill: <StatusPill status={b.refund} /> });
  return (
    <Card style={{ marginBottom: spacing[4] }}>
      {rows.map((r) => (
        <View key={r.title} style={styles.row}>
          <Text style={styles.title}>{r.title}</Text>
          {r.pill}
        </View>
      ))}
      <Text style={styles.summary}>{b.summary}</Text>
      {b.refund || status === 'CANCELLED' ? (
        <Pressable onPress={() => router.push('/refunds')} accessibilityRole="link" accessibilityLabel="See all refunds" hitSlop={8}>
          <Text style={styles.link}>See all refunds</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing[2], gap: spacing[3] },
  title: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  summary: { fontSize: fontSize.sm, color: colors.muted, marginTop: spacing[2], lineHeight: 20 },
  link: { fontSize: fontSize.sm, fontWeight: '600', color: colors.textGreen, marginTop: spacing[2], textDecorationLine: 'underline' },
});
