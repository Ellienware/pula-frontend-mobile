import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../constants/theme';
import { branchApi } from '../services/branchApi';
import type { Branch } from '../types/branch';
import { Button } from './Button';
import { Card } from './Card';
import { formatMoney } from './MoneyDisplay';
import { ErrorState, LoadingState } from './States';

const NEXT: Record<string, { label: string; to: 'PROCESSING' | 'READY' | 'COMPLETED' } | undefined> = {
  PAID: { label: 'Start processing', to: 'PROCESSING' },
  PROCESSING: { label: 'Mark ready', to: 'READY' },
  READY: { label: 'Mark completed', to: 'COMPLETED' },
};
const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/** Orders placed for this branch. Needs VIEW_ORDERS; the status buttons need FULFIL_ORDERS. The backend decides. */
export function BranchOrdersSection({ branch }: { branch: Branch }) {
  const queryClient = useQueryClient();
  const perms = new Set(branch.yourPermissions);
  const key = ['branch-orders', branch.businessId, branch.id];
  const orders = useQuery({ queryKey: key, enabled: perms.has('VIEW_ORDERS'), queryFn: () => branchApi.orders(branch.businessId, branch.id), retry: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!perms.has('VIEW_ORDERS')) return null;
  if (orders.isLoading) return <LoadingState />;
  if (orders.isError) return <Card><Text style={styles.title}>Branch orders</Text><ErrorState message={message(orders.error)} onRetry={() => orders.refetch()} /></Card>;

  async function step(id: string, to: 'PROCESSING' | 'READY' | 'COMPLETED') {
    if (busy) return; // blocks double taps
    setBusy(id); setErr(null);
    try { await branchApi.fulfil(branch.businessId, branch.id, id, to); await queryClient.invalidateQueries({ queryKey: key }); }
    catch (e) { setErr(message(e)); } finally { setBusy(null); }
  }
  return (
    <Card>
      <Text style={styles.title}>Branch orders</Text>
      {err && <Text style={styles.error}>{err}</Text>}
      {orders.data?.length === 0 && <Text style={styles.muted}>No orders for this branch yet.</Text>}
      {orders.data?.map((o) => {
        const next = NEXT[o.status];
        return (
          <View key={o.id} style={styles.item}>
            <Text style={styles.name}>{formatMoney(o.total, o.currency)} · {o.status.replace(/_/g, ' ')}</Text>
            <Text style={styles.muted}>{new Date(o.createdAt).toLocaleString()}{o.buyerName ? ` · ${o.buyerName}` : ''}</Text>
            <Text style={styles.muted}>{o.items.join(', ')}</Text>
            {next && perms.has('FULFIL_ORDERS') && <Button label={busy === o.id ? 'Working…' : next.label} disabled={busy === o.id} onPress={() => step(o.id, next.to)} />}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  name: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
  item: { gap: spacing[1], borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing[2], marginTop: spacing[2] },
});
