import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { DELIVERY_STATUS_LABELS, FULFILMENT_OPTION_LABELS } from '../../lib/marketLabels';
import { foodApi } from '../../services/foodApi';
import type { DeliveryRequestResponse, OrderResponse } from '../../types/api';
import { Badge, Card } from '../Card';
import { Button } from '../Button';
import { FoodReviewForm } from './FoodReviewForm';

/** What the status means for a food order, in plain words, from the customer's side. */
function headline(order: OrderResponse, deliveryStatus: string | null): { text: string; fg: string; bg: string } {
  const d = order.restaurantDecision;
  const red = { fg: colors.dangerStrong, bg: colors.dangerSoft };
  const amber = { fg: colors.warning, bg: colors.warningSoft };
  const blue = { fg: colors.info, bg: colors.infoSoft };
  const green = { fg: colors.successStrong, bg: colors.successSoft };
  if (d === 'REJECTED') return { text: "The restaurant couldn't make this order. You're being refunded.", ...red };
  if (d === 'WITHDRAWN') return { text: "You cancelled this order. You're being refunded.", ...red };
  if (order.status === 'REFUNDED') return { text: 'Refunded.', ...red };
  if (order.status === 'REFUND_PENDING') return { text: 'Your refund is being processed.', ...red };
  switch (order.status) {
    case 'PAID': return { text: 'Waiting for the restaurant to accept your order.', ...amber };
    case 'PROCESSING': return { text: 'The restaurant is preparing your food.', ...blue };
    case 'READY':
      if (order.fulfilmentMethod === 'CUSTOMER_PICKUP') return { text: 'Ready for collection.', ...green };
      if (deliveryStatus === 'PICKED_UP') return { text: 'Out for delivery.', ...blue };
      if (deliveryStatus === 'ACCEPTED') return { text: 'A driver has accepted and is on the way to collect your food.', ...blue };
      return { text: "Your food is ready. We're finding a PULA Ride driver.", ...amber };
    case 'COMPLETED': return { text: order.fulfilmentMethod === 'CUSTOMER_PICKUP' ? 'Collected. Enjoy!' : 'Delivered. Enjoy!', ...green };
    default: return { text: '', ...blue };
  }
}

/**
 * Food-specific part of the order screen: plain-language progress, the customer's cancel option and
 * review form. The server decides everything; this only shows choices that are currently possible
 * and reports the server's answer if one is refused.
 */
export function FoodOrderSection({ order, isSeller, delivery }: { order: OrderResponse; isSeller: boolean; delivery: DeliveryRequestResponse | null }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const delivered = !!order.fulfilmentMethod && order.fulfilmentMethod !== 'CUSTOMER_PICKUP';
  const head = headline(order, delivery?.status ?? null);

  const cancel = useMutation({
    mutationFn: () => foodApi.cancel(order.id),
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['order', order.id] });
    },
    onError: (e) => setError(e instanceof ApiError || e instanceof NetworkError ? e.message : 'Could not cancel this order'),
  });

  const canTryCancel =
    !isSeller && order.restaurantDecision !== 'WITHDRAWN' &&
    ((order.status === 'PAID' && order.restaurantDecision === 'PENDING') ||
      (order.status === 'READY' && order.fulfilmentMethod === 'MOMORIDE_DELIVERY' && (!delivery || delivery.status === 'REQUESTED')));

  function confirmCancel() {
    Alert.alert('Cancel this order?', "You'll be refunded.", [
      { text: 'Keep order', style: 'cancel' },
      { text: 'Cancel order', style: 'destructive', onPress: () => cancel.mutate() },
    ]);
  }

  return (
    <View style={{ gap: spacing[3], marginBottom: spacing[4] }}>
      <Text style={styles.fact}>
        {order.fulfilmentMethod ? FULFILMENT_OPTION_LABELS[order.fulfilmentMethod] : ''}
        {delivered && order.deliveryAddress ? ` · to ${order.deliveryAddress}` : ''}
      </Text>
      {order.customerNote ? <Text style={styles.note}>Note: {order.customerNote}</Text> : null}

      {!isSeller && head.text ? (
        <Card style={{ gap: spacing[2] }}>
          <Badge label="Status" fg={head.fg} bg={head.bg} />
          <Text style={styles.headline} accessibilityLiveRegion="polite">{head.text}</Text>
        </Card>
      ) : null}
      {order.rejectionReason && (order.restaurantDecision === 'REJECTED' || order.restaurantDecision === 'WITHDRAWN') ? (
        <Text style={styles.muted}>Reason: {order.rejectionReason}</Text>
      ) : null}

      {delivery && delivered ? (
        <Card>
          <Text style={styles.headline}>{DELIVERY_STATUS_LABELS[delivery.status]}</Text>
          {delivery.driverName ? <Text style={styles.muted}>Driver: {delivery.driverName}</Text> : null}
          <Text style={styles.muted}>{delivery.pickupLocation} → {delivery.dropoffLocation}</Text>
        </Card>
      ) : null}
      {!delivery && order.status === 'READY' && order.fulfilmentMethod === 'MOMORIDE_DELIVERY' ? (
        <Text style={styles.muted}>Driver matching starts as soon as the order is ready. Nothing more to request.</Text>
      ) : null}

      {canTryCancel ? (
        <View style={{ gap: spacing[2] }}>
          <Button label="Cancel order" onPress={confirmCancel} variant="danger" loading={cancel.isPending} />
          {order.status === 'READY' ? <Text style={styles.muted}>If no driver has taken your delivery after a while you can cancel for a full refund.</Text> : null}
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {isSeller ? <Button label="Open kitchen queue" onPress={() => router.push('/seller/food')} variant="secondary" /> : null}

      {!isSeller && order.status === 'COMPLETED' ? <FoodReviewForm order={order} delivered={delivered} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fact: { fontSize: fontSize.sm, color: colors.ink, fontWeight: '600' },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  note: { fontSize: fontSize.sm, color: colors.ink, backgroundColor: colors.infoSoft, padding: spacing[3], borderRadius: 12 },
  headline: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
});
