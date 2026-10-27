import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';
import { formatMoney } from '../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { StatusPill } from '../../components/StatusPill';
import { colors, fontSize, spacing } from '../../constants/theme';
import { paymentStatusLabel } from '../../lib/statusLabels';
import { receiptsApi, type ReceiptResponse } from '../../services/receiptsApi';

function receiptText(r: ReceiptResponse): string {
  return [
    `PULA receipt ${r.receiptNumber}`, `Date: ${new Date(r.createdAt).toLocaleString()}`, `From: ${r.payerName}`, `To: ${r.payeeLabel}`,
    `For: ${r.description}`, `Amount: ${formatMoney(r.amount, r.currency)}`, `Status: ${paymentStatusLabel(r.status).label}`,
    'This receipt records a simulated payment. No real money moved and nobody was actually paid.',
  ].join('\n');
}

/** Simulated payment receipts, including taxi fares. */
export default function RideReceiptsScreen() {
  const receipts = useQuery({ queryKey: ['receipts'], queryFn: () => receiptsApi.mine() });
  const [open, setOpen] = useState<string | null>(null);
  const list = receipts.data?.content ?? [];

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Receipts and history', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={receipts.isRefetching} onRefresh={() => { void receipts.refetch(); }} />}>
        <DemoPaymentNotice kind="taxi" />
        {receipts.isLoading ? <LoadingState /> : null}
        {receipts.isError ? <ErrorState message="We couldn't load your receipts." onRetry={() => void receipts.refetch()} /> : null}
        {receipts.data ? (
          <>
            <Text style={styles.section} accessibilityRole="header">Receipts</Text>
            {list.length === 0 ? <EmptyState title="No receipts yet" description="When a payment is recorded, its receipt will appear here." /> : list.map((r) => {
              const on = open === r.id;
              return (
                <Pressable key={r.id} onPress={() => setOpen(on ? null : r.id)} accessibilityRole="button" accessibilityState={{ expanded: on }}>
                  <Card>
                    <Text style={styles.h}>{r.description}</Text>
                    <Text style={styles.muted}>{r.receiptNumber} · {new Date(r.createdAt).toLocaleDateString()}</Text>
                    <View style={styles.row}>
                      <Text style={styles.amount}>{formatMoney(r.amount, r.currency)}</Text>
                      <StatusPill status={paymentStatusLabel(r.status)} />
                    </View>
                    {on ? (
                      <View style={{ marginTop: spacing[3], gap: spacing[1] }}>
                        <Text style={styles.body}>From: {r.payerName}</Text>
                        <Text style={styles.body}>To: {r.payeeLabel}</Text>
                        {r.providerReference ? <Text style={styles.body}>Demo reference: {r.providerReference}</Text> : null}
                        <Text style={styles.muted}>This receipt records a simulated payment. No real money moved and nobody was actually paid.</Text>
                        <Button label="Share receipt" variant="secondary" onPress={() => void Share.share({ message: receiptText(r) })} />
                      </View>
                    ) : null}
                  </Card>
                </Pressable>
              );
            })}
          </>
        ) : null}

      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: spacing[16] },
  section: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  h: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: '#6b6b69' },
  body: { fontSize: fontSize.sm, color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing[2], gap: spacing[2] },
  amount: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
});
