import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { StockPaymentSession } from '../../types/api';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { marketApi } from '../../services/marketApi';
import { friendlyError, parseRiskError, riskApi } from '../../services/riskOutcome';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';

type Tab = 'buying' | 'supplying';

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Awaiting payment', PAYMENT_PROCESSING: 'Processing',
  PAID: 'Paid — awaiting supplier', CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing stock', READY_FOR_COLLECTION: 'Ready for collection',
  OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled', REFUNDED: 'Refunded',
};

export default function StockOrdersScreen() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('buying');

  const buyerOrders = useQuery({
    queryKey: ['my-stock-orders'],
    queryFn: () => marketApi.myStockOrders(),
    enabled: tab === 'buying',
  });

  const supplierOrders = useQuery({
    queryKey: ['supplier-stock-orders'],
    queryFn: () => marketApi.supplierStockOrders(),
    enabled: tab === 'supplying',
  });

  const [sessions, setSessions] = useState<Record<string, StockPaymentSession>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const done = () => { setActionError(null); queryClient.invalidateQueries({ queryKey: ['my-stock-orders'] }); };
  const fail = (e: unknown) => setActionError(friendlyError(e));

  // Payment is confirmed by the BACKEND with the provider; the app never marks anything paid.
  const pay = useMutation({
    mutationFn: async (orderId: string) => {
      try {
        return await marketApi.payStockOrder(orderId, false);
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        // Server-side transaction-risk gate. STEP_UP: the signed-in owner re-confirms THIS exact amount and the server records it.
        // REVIEW / BLOCKED / RETRY surface the server's safe, non-accusatory message (via fail) and no payment starts.
        const risk = parseRiskError(e);
        if (risk && risk.kind === 'STEP_UP' && risk.assessmentId) {
          const order = (buyerOrders.data?.content ?? []).find((o) => o.id === orderId);
          if (!order) throw e;
          const ok = await new Promise<boolean>((resolve) => Alert.alert(
            'Confirm this payment', `${risk.message}\n\nPay ${order.total} ${order.currency} for this order?`,
            [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: 'Confirm and pay', onPress: () => resolve(true) }],
            { cancelable: true, onDismiss: () => resolve(false) }));
          if (!ok) throw new Error('Payment not started');
          await riskApi.confirmStepUp(risk.assessmentId, order.total, order.currency);
          return await marketApi.payStockOrder(orderId, false);
        }
        if (risk) throw e;
        // Unusual payment: needs an explicit "I'm sure" before PULA starts it.
        if (msg.startsWith('RISK_CONFIRMATION_REQUIRED|')) {
          const sure = await new Promise<boolean>((resolve) => Alert.alert(
            'Check before you pay', msg.replace('RISK_CONFIRMATION_REQUIRED|', ''),
            [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
             { text: 'I am sure', style: 'destructive', onPress: () => resolve(true) }],
            { cancelable: true, onDismiss: () => resolve(false) }));
          if (sure) return await marketApi.payStockOrder(orderId, true);
          throw new Error('Payment not started');
        }
        throw e;
      }
    },
    onSuccess: (sess) => { setSessions((p) => ({ ...p, [sess.orderId]: sess })); if (sess.checkoutUrl) Linking.openURL(sess.checkoutUrl); done(); },
    onError: fail,
  });
  // SIMULATED business-wallet payment: the server returns the amount, the owner confirms exactly that, the backend decides.
  const walletPay = useMutation({
    mutationFn: async (orderId: string) => {
      let sess: StockPaymentSession;
      try {
        sess = await marketApi.startStockWalletPayment(orderId, false);
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        if (!msg.startsWith('RISK_CONFIRMATION_REQUIRED|')) throw e;
        const sure = await new Promise<boolean>((resolve) => Alert.alert(
          'Check before you pay', msg.replace('RISK_CONFIRMATION_REQUIRED|', ''),
          [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
           { text: 'I am sure', style: 'destructive', onPress: () => resolve(true) }],
          { cancelable: true, onDismiss: () => resolve(false) }));
        if (!sure) throw new Error('Payment not started');
        sess = await marketApi.startStockWalletPayment(orderId, true);
      }
      const ok = await new Promise<boolean>((resolve) => Alert.alert(
        'Pay from demo wallet?', `Pay R${sess.amount} from your business's DEMO wallet. Simulated funds only: no real money moves and the supplier is not paid in the real world.`,
        [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: 'Confirm', onPress: () => resolve(true) }],
        { cancelable: true, onDismiss: () => resolve(false) }));
      if (!ok) return null;
      return await marketApi.payStockOrderFromWallet(orderId, sess.amount);
    },
    onSuccess: (r) => {
      done();
      if (r && !r.paid) setActionError('The payment is not confirmed yet. Check the order status shortly.');
    },
    onError: fail,
  });
  const refreshPay = useMutation({
    mutationFn: (orderId: string) => marketApi.refreshStockPayment(orderId),
    onSuccess: (sess) => { setSessions((p) => ({ ...p, [sess.orderId]: sess })); done(); },
    onError: fail,
  });
  const sandboxPay = useMutation({
    mutationFn: (reference: string) => marketApi.sandboxCompletePayment(reference),
    onSuccess: done, onError: fail,
  });
  const redispatch = useMutation({
    mutationFn: (orderId: string) => marketApi.redispatchStockOrder(orderId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplier-stock-orders'] }),
    onError: fail,
  });
  const cancel = useMutation({
    mutationFn: (orderId: string) => marketApi.cancelStockOrder(orderId),
    onSuccess: done, onError: fail,
  });

  const advance = useMutation({
    mutationFn: ({ orderId, to }: { orderId: string; to: string }) =>
      marketApi.advanceStockOrder(orderId, to),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['supplier-stock-orders'] }),
    onError: fail,
  });

  const orders = tab === 'buying'
    ? (buyerOrders.data?.content ?? [])
    : (supplierOrders.data?.content ?? []);
  const isLoading = tab === 'buying' ? buyerOrders.isLoading : supplierOrders.isLoading;
  const isError = tab === 'buying' ? buyerOrders.isError : supplierOrders.isError;
  const refetch = tab === 'buying' ? buyerOrders.refetch : supplierOrders.refetch;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
        <DemoPaymentNotice kind="checkout" />
      <Stack.Screen options={{ headerShown: true, title: 'Stock orders', headerStyle: { backgroundColor: colors.paper } }} />

      <View style={styles.tabBar}>
        {(['buying', 'supplying'] as Tab[]).map((t) => (
          <Pressable accessibilityRole="button" key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'buying' ? "I'm buying" : "I'm supplying"}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'supplying' && (
        <Pressable onPress={() => router.push('/market/pool')} accessibilityRole="button">
          <Text style={styles.linkText}>Manage your driver pool →</Text>
        </Pressable>
      )}
      {actionError && <Text style={styles.errorText}>{actionError}</Text>}

      {isLoading ? <LoadingState label="Loading orders…" /> :
        isError ? <ErrorState message="Could not load stock orders." onRetry={refetch} /> :
        orders.length === 0 ? (
          <EmptyState
            title="No stock orders yet"
            description={tab === 'buying'
              ? 'Browse PULA Market — Stock to place your first procurement order.'
              : 'When buyers place stock orders with your business they\'ll appear here.'}
          />
        ) : orders.map((order) => (
          <View key={order.id} style={styles.orderCard}>
            <View style={styles.orderHeader}>
              <Text style={styles.orderParty} numberOfLines={1}>
                {tab === 'buying' ? `From: ${order.supplierBusinessName}` : `To: ${order.buyerBusinessName}`}
              </Text>
              <View style={styles.statusBadge}>
                <Text style={styles.statusText}>{STATUS_LABELS[order.status] ?? order.status}</Text>
              </View>
            </View>

            {order.items.map((item, i) => (
              <View key={i} style={styles.itemRow}>
                <Text style={styles.itemName} numberOfLines={1}>{item.productName} × {item.quantityPacks}</Text>
                <Text style={styles.itemPrice}>R{item.lineTotal}</Text>
              </View>
            ))}

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalAmount}>R{order.total}</Text>
            </View>

            {tab === 'buying' && order.status === 'PENDING_PAYMENT' && (
              <View style={{ gap: spacing[2] }}>
                <Pressable accessibilityRole="button" style={styles.advanceBtn} disabled={pay.isPending} onPress={() => pay.mutate(order.id)}>
                  <Text style={styles.advanceBtnText}>{pay.isPending ? 'Starting payment…' : `Pay R${order.total}`}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={styles.advanceBtn} disabled={walletPay.isPending || pay.isPending} onPress={() => walletPay.mutate(order.id)}>
                  <Text style={styles.advanceBtnText}>{walletPay.isPending ? 'Working…' : 'Pay from demo wallet (simulated)'}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => Alert.alert('Cancel order?', 'Reserved stock will be released.', [
                  { text: 'Keep' }, { text: 'Cancel order', style: 'destructive', onPress: () => cancel.mutate(order.id) }])}>
                  <Text style={styles.linkText}>Cancel order</Text>
                </Pressable>
              </View>
            )}
            {tab === 'buying' && order.status === 'PAYMENT_PROCESSING' && (
              <View style={{ gap: spacing[2] }}>
                {sessions[order.id]?.sandbox && (
                  <Text style={styles.hint}>Demo payment — no real money moves. No supplier is actually paid.</Text>
                )}
                <Text style={styles.hint}>Waiting for the payment provider. The order is only marked paid once PULA verifies it.</Text>
                {sessions[order.id]?.sandbox && (
                  <Pressable accessibilityRole="button" style={styles.advanceBtn} onPress={() => sandboxPay.mutate(sessions[order.id].reference)}>
                    <Text style={styles.advanceBtnText}>Complete sandbox payment</Text>
                  </Pressable>
                )}
                {sessions[order.id]?.checkoutUrl && (
                  <Pressable accessibilityRole="button" style={styles.advanceBtn} onPress={() => Linking.openURL(sessions[order.id].checkoutUrl as string)}>
                    <Text style={styles.advanceBtnText}>Open payment page</Text>
                  </Pressable>
                )}
                <Pressable accessibilityRole="button" onPress={() => refreshPay.mutate(order.id)}>
                  <Text style={styles.linkText}>{refreshPay.isPending ? 'Checking…' : 'Check payment status'}</Text>
                </Pressable>
              </View>
            )}
            {tab === 'buying' && order.fulfilmentMethod !== 'SELF_COLLECTION' && order.status === 'READY_FOR_COLLECTION' && (
              <Text style={styles.hint}>Waiting for a driver to accept the delivery.</Text>
            )}

            {tab === 'supplying' && order.status === 'PAID' && (
              <Pressable accessibilityRole="button" style={styles.advanceBtn} onPress={() => advance.mutate({ orderId: order.id, to: 'CONFIRMED' })}>
                <Text style={styles.advanceBtnText}>Confirm order</Text>
              </Pressable>
            )}
            {tab === 'supplying' && order.status === 'CONFIRMED' && (
              <Pressable accessibilityRole="button" style={styles.advanceBtn} onPress={() => advance.mutate({ orderId: order.id, to: 'PREPARING' })}>
                <Text style={styles.advanceBtnText}>Mark as preparing</Text>
              </Pressable>
            )}
            {tab === 'supplying' && order.status === 'PREPARING' && (
              <Pressable accessibilityRole="button" style={styles.advanceBtn} onPress={() => advance.mutate({ orderId: order.id, to: 'READY_FOR_COLLECTION' })}>
                <Text style={styles.advanceBtnText}>
                  {order.fulfilmentMethod === 'SELF_COLLECTION' ? 'Ready for collection' : 'Ready — send to delivery'}
                </Text>
              </Pressable>
            )}
            {tab === 'supplying' && order.status === 'READY_FOR_COLLECTION' && order.fulfilmentMethod === 'SELF_COLLECTION' && (
              <Pressable accessibilityRole="button" style={styles.advanceBtn} onPress={() => advance.mutate({ orderId: order.id, to: 'DELIVERED' })}>
                <Text style={styles.advanceBtnText}>Mark as collected</Text>
              </Pressable>
            )}
            {tab === 'supplying' && order.status === 'READY_FOR_COLLECTION' && order.fulfilmentMethod !== 'SELF_COLLECTION' && (
              <Text style={styles.hint}>
                {order.fulfilmentMethod === 'WHOLESALER_DELIVERY' ? 'Sent to your driver pool.' : 'Sent to PULA Ride drivers.'}
              </Text>
            )}
            {tab === 'supplying' && order.status === 'READY_FOR_COLLECTION' && order.fulfilmentMethod !== 'SELF_COLLECTION' && (
              <Pressable accessibilityRole="button" onPress={() => redispatch.mutate(order.id)}>
                <Text style={styles.linkText}>Send to drivers again (if the driver cancelled)</Text>
              </Pressable>
            )}
          </View>
        ))
      }
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], gap: spacing[4], paddingBottom: spacing[16] },
  tabBar: { flexDirection: 'row', backgroundColor: colors.cardSunken, borderRadius: radius.md, padding: 3, marginBottom: spacing[4] },
  tab: { flex: 1, paddingVertical: spacing[2], borderRadius: radius.sm, alignItems: 'center' },
  tabActive: { backgroundColor: colors.card },
  tabText: { fontSize: fontSize.sm, color: colors.muted, fontWeight: '600' },
  tabTextActive: { color: colors.ink },
  orderCard: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2], shadowColor: colors.ink, shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[2] },
  orderParty: { flex: 1, fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  statusBadge: { backgroundColor: colors.goldSoft, borderRadius: radius.sm, paddingHorizontal: spacing[2], paddingVertical: 2 },
  statusText: { fontSize: 10, color: colors.goldStrong, fontWeight: '700' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.line },
  itemName: { flex: 1, fontSize: fontSize.xs, color: colors.muted },
  itemPrice: { fontSize: fontSize.xs, fontWeight: '600', color: colors.ink },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing[2] },
  totalLabel: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  totalAmount: { fontSize: fontSize.sm, fontWeight: '800', color: colors.ink },
  advanceBtn: { backgroundColor: colors.gold, borderRadius: radius.md, paddingVertical: spacing[3], alignItems: 'center', marginTop: spacing[2] },
  errorText: { color: colors.dangerStrong, fontSize: fontSize.sm },
  hint: { fontSize: fontSize.xs, color: colors.muted },
  linkText: { color: colors.goldStrong, fontWeight: '700', fontSize: fontSize.sm, textAlign: 'center' },
  advanceBtnText: { color: colors.white, fontWeight: '700', fontSize: fontSize.sm },
});
