import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { FULFILMENT_OPTION_LABELS } from '../../lib/marketLabels';
import { foodApi } from '../../services/foodApi';
import { marketApi } from '../../services/marketApi';
import type { OrderResponse } from '../../types/api';
import { Badge, Card } from '../Card';
import { Button } from '../Button';
import { formatMoney } from '../MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../States';

/**
 * The kitchen queue. The restaurant must accept or reject each paid order (it is refunded if it
 * doesn't answer in time), then moves it through preparing and ready. For PULA Ride delivery there is
 * nothing else to do: when an order is marked ready, driver matching starts automatically, and the
 * delivery is completed by the driver, not by the restaurant.
 */
export function KitchenQueue() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['kitchen-orders'], queryFn: () => marketApi.sellingOrders({ size: 50 }), refetchInterval: 15000 });
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const act = useMutation({
    mutationFn: async (v: { id: string; run: () => Promise<unknown> }) => v.run(),
    onMutate: (v) => { setBusyId(v.id); setError(null); },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['kitchen-orders'] }),
    onError: (e) => setError(e instanceof ApiError || e instanceof NetworkError ? e.message : "That didn't work"),
    onSettled: () => setBusyId(null),
  });

  if (query.isLoading) return <LoadingState label="Loading orders…" />;
  if (query.isError || !query.data) return <ErrorState message="We couldn't load your kitchen queue." onRetry={query.refetch} error={query.error} />;

  const food = query.data.content.filter((o) => o.kind === 'FOOD');
  const needsAnswer = food.filter((o) => o.status === 'PAID' && o.restaurantDecision === 'PENDING');
  const active = food.filter((o) => o.status === 'PROCESSING' || o.status === 'READY');
  const recent = food.filter((o) => !needsAnswer.includes(o) && !active.includes(o)).slice(0, 10);

  function reject(o: OrderResponse) {
    // Alert.prompt is iOS-only; a fixed list of reasons works on every platform and gives the customer a clear message.
    const reasons = ["We're out of an item", "We're too busy right now", "We're closing soon"];
    Alert.alert('Reject this order?', 'The customer is refunded and sees your reason.', [
      ...reasons.map((reason) => ({ text: reason, onPress: () => act.mutate({ id: o.id, run: () => foodApi.reject(o.id, reason) }) })),
      { text: 'Keep order', style: 'cancel' as const },
    ]);
  }

  const card = (o: OrderResponse) => {
    const delivery = !!o.fulfilmentMethod && o.fulfilmentMethod !== 'CUSTOMER_PICKUP';
    const secondsLeft = o.acceptDeadlineAt ? Math.max(0, Math.round((new Date(o.acceptDeadlineAt).getTime() - now) / 1000)) : null;
    const busy = busyId === o.id;
    return (
      <Card key={o.id} style={{ gap: spacing[2], marginBottom: spacing[3] }}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{o.buyerName}</Text>
            <Text style={styles.muted}>{new Date(o.createdAt).toLocaleTimeString()} · {o.fulfilmentMethod ? FULFILMENT_OPTION_LABELS[o.fulfilmentMethod] : ''}</Text>
          </View>
          <Text style={styles.name}>{formatMoney(o.subtotal, o.currency)}</Text>
        </View>
        {delivery && o.deliveryFee != null ? <Text style={styles.muted}>+ {formatMoney(o.deliveryFee, o.currency)} delivery (not your income when PULA Ride delivers)</Text> : null}
        {o.items.map((i, idx) => (
          <Text key={`${i.productId}-${idx}`} style={styles.fact}>
            {i.quantity} × {i.productName}{i.modifiers && i.modifiers.length > 0 ? ` — ${i.modifiers.map((m) => m.name).join(', ')}` : ''}
          </Text>
        ))}
        {o.customerNote ? <Text style={styles.note}>Customer note: {o.customerNote}</Text> : null}
        {delivery && o.deliveryAddress ? <Text style={styles.muted}>Deliver to: {o.deliveryAddress}</Text> : null}

        {o.status === 'PAID' && o.restaurantDecision === 'PENDING' ? (
          <View style={{ gap: spacing[2] }}>
            {secondsLeft !== null ? (
              <Badge
                label={secondsLeft > 0 ? `Answer within ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` : 'Time is up'}
                fg={secondsLeft < 120 ? colors.dangerStrong : colors.warning}
                bg={secondsLeft < 120 ? colors.dangerSoft : colors.warningSoft}
              />
            ) : null}
            <Button label="Accept" onPress={() => act.mutate({ id: o.id, run: () => foodApi.accept(o.id) })} loading={busy} fullWidth />
            <Button label="Reject" onPress={() => reject(o)} variant="danger" disabled={busy} fullWidth />
          </View>
        ) : null}
        {o.status === 'PROCESSING' ? (
          <Button
            label={o.fulfilmentMethod === 'MOMORIDE_DELIVERY' ? 'Food is ready — find a driver' : 'Mark ready'}
            onPress={() => act.mutate({ id: o.id, run: () => marketApi.updateOrderStatus(o.id, 'READY') })}
            loading={busy}
            fullWidth
          />
        ) : null}
        {o.status === 'READY' && o.fulfilmentMethod === 'MOMORIDE_DELIVERY' ? (
          <Text style={styles.muted}>Waiting for a PULA Ride driver. The driver confirms collection and delivery.</Text>
        ) : null}
        {o.status === 'READY' && o.fulfilmentMethod !== 'MOMORIDE_DELIVERY' ? (
          <Button
            label={o.fulfilmentMethod === 'CUSTOMER_PICKUP' ? 'Customer collected' : 'Delivered'}
            onPress={() => act.mutate({ id: o.id, run: () => marketApi.updateOrderStatus(o.id, 'COMPLETED') })}
            loading={busy}
            fullWidth
          />
        ) : null}
        <Text style={styles.link} onPress={() => router.push(`/order/${o.id}`)}>Order details</Text>
      </Card>
    );
  };

  return (
    <View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.heading}>Needs your answer {needsAnswer.length > 0 ? `(${needsAnswer.length})` : ''}</Text>
      {needsAnswer.length === 0 ? <Text style={styles.muted}>No new orders waiting.</Text> : needsAnswer.map(card)}
      <Text style={styles.heading}>In the kitchen</Text>
      {active.length === 0 ? <Text style={styles.muted}>Nothing being prepared.</Text> : active.map(card)}
      {recent.length > 0 ? <Text style={styles.heading}>Recent</Text> : null}
      {recent.map((o) => (
        <Text key={o.id} style={styles.fact} onPress={() => router.push(`/order/${o.id}`)}>
          {o.buyerName} · {formatMoney(o.subtotal, o.currency)} · {o.restaurantDecision === 'REJECTED' || o.restaurantDecision === 'WITHDRAWN' ? 'Not fulfilled' : o.status}
        </Text>
      ))}
      {food.length === 0 ? <EmptyState title="No food orders yet" description="Orders appear here as soon as customers pay." /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginTop: spacing[4], marginBottom: spacing[2] },
  name: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  fact: { fontSize: fontSize.sm, color: colors.ink, paddingVertical: 2 },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  note: { fontSize: fontSize.sm, color: colors.ink, backgroundColor: colors.infoSoft, padding: spacing[3], borderRadius: 12 },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong, marginBottom: spacing[2] },
  link: { fontSize: fontSize.sm, color: colors.goldStrong, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[3] },
});
