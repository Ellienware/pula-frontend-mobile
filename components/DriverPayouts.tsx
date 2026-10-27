import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { payoutApi } from '../services/fundingApi';
import { DemoPaymentNotice } from './DemoPaymentNotice';

/** Driver's own delivery earnings. Status comes from the backend/provider, never from the app. */
export function DriverPayouts() {
  const q = useQuery({ queryKey: ['my-payouts'], queryFn: () => payoutApi.mine() });
  const rows = q.data?.content ?? [];
  if (q.isLoading || q.isError || rows.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Delivery earnings</Text>
      <DemoPaymentNotice kind="payout" />
      {rows.map((p) => (
        <View key={p.id} style={styles.row}>
          <Text style={styles.amount}>R{p.amount}{p.sandbox ? '  (sandbox — no real money)' : ''}</Text>
          <Text style={[styles.status, p.status === 'FAILED' && { color: colors.dangerStrong }]}>{p.status}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  title: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[2] },
  amount: { flex: 1, fontSize: fontSize.sm, color: colors.ink },
  status: { fontSize: fontSize.xs, fontWeight: '700', color: colors.goldStrong },
});
