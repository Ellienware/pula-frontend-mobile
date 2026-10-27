import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '../components/Card';
import { DemoPaymentNotice } from '../components/DemoPaymentNotice';
import { formatMoney } from '../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { StatusPill } from '../components/StatusPill';
import { colors, fontSize, spacing } from '../constants/theme';
import { buildRefundList, summariseRefunds, type RefundItem } from '../lib/refundLogic';
import { refundStatusLabel } from '../lib/statusLabels';
import { bulkApi } from '../services/bulkApi';
import { marketApi } from '../services/marketApi';

function open(i: RefundItem) {
  if (i.source === 'ORDER') router.push(`/order/${i.refId}`);
  else if (i.source === 'STOCK_ORDER') router.push('/(tabs)/market/stock-orders');
  else router.push(`/bulk/${i.refId}`);
}

/**
 * Refund status in one place. There is no refund-list endpoint, so this reads the order, stock-order and collective-purchase
 * lists the app already loads. Every refund shown is a SIMULATED record: nothing is sent to a real account.
 */
export default function RefundsScreen() {
  const q = useQuery({
    queryKey: ['refunds-overview'],
    queryFn: async (): Promise<RefundItem[]> => {
      const [orders, stock, allocs] = await Promise.allSettled([marketApi.myOrders({ size: 50 }), marketApi.myStockOrders(), bulkApi.myAllocations()]);
      // Orders exist for every account. Stock and collective lists are business-only, so a refusal there is normal.
      if (orders.status === 'rejected') throw orders.reason;
      return buildRefundList({
        orders: orders.value.content,
        stockOrders: stock.status === 'fulfilled' ? stock.value.content : [],
        allocations: allocs.status === 'fulfilled' ? allocs.value.content : [],
      });
    },
  });
  const items = q.data ?? [];
  const s = summariseRefunds(items);

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Refunds', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Text style={styles.muted}>Where each refund stands, kept separate from the order itself.</Text>
        <DemoPaymentNotice kind="refund" />
        {q.isLoading ? <LoadingState /> : null}
        {q.isError ? <ErrorState message="We couldn't load your refunds." onRetry={() => void q.refetch()} /> : null}
        {q.data ? (
          <>
            <Text style={styles.summary} accessibilityRole="summary">Requested: {s.requested} · Recorded (demo): {s.recorded} · Due (demo): {s.due}</Text>
            {items.length === 0 ? (
              <EmptyState title="No refunds" description="When an order or collective purchase is refunded, it will show up here." />
            ) : (
              items.map((i) => (
                <Pressable key={i.key} onPress={() => open(i)} accessibilityRole="button" accessibilityLabel={`${i.title}, ${i.sourceLabel}`}>
                  <Card>
                    <Text style={styles.h}>{i.title}</Text>
                    <Text style={styles.muted}>{i.sourceLabel}{i.date ? ` · ${new Date(i.date).toLocaleDateString()}` : ''}</Text>
                    <View style={styles.row}>
                      {i.amount != null ? <Text style={styles.amount}>{formatMoney(i.amount, i.currency)}</Text> : <View />}
                      <StatusPill status={refundStatusLabel(i.statusKey)} />
                    </View>
                  </Card>
                </Pressable>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: spacing[16] },
  muted: { fontSize: fontSize.sm, color: '#6b6b69' },
  summary: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
  h: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing[2], gap: spacing[2] },
  amount: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
});
