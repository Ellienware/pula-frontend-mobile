import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { DemoPaymentNotice } from '../../../components/DemoPaymentNotice';
import { OrderStatusBlocks } from '../../../components/OrderStatusBlocks';
import { ConsumerPaymentPanel } from '../../../components/ConsumerPaymentPanel';
import { FoodOrderSection } from '../../../components/food/FoodOrderSection';
import { formatMoney, MoneyDisplay } from '../../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { ApiError, NetworkError } from '../../../lib/apiClient';
import { DELIVERY_STATUS_LABELS, FULFILMENT_OPTION_LABELS } from '../../../lib/marketLabels';
import { deliveryApi } from '../../../services/deliveryApi';
import { marketApi } from '../../../services/marketApi';
import type { FulfilmentOption } from '../../../types/enums';
import { NEXT_ORDER_STATUSES, ORDER_STATUS_LABELS } from '../../../types/api';
import type { OrderStatus } from '../../../types/enums';

const FULFILMENT_CHOICES: FulfilmentOption[] = ['CUSTOMER_PICKUP', 'SELLER_DELIVERY', 'MOMORIDE_DELIVERY'];

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['order', id], queryFn: () => marketApi.order(id) });
  const myBusinessQuery = useQuery({ queryKey: ['my-business'], queryFn: marketApi.myBusiness, retry: false });
  const deliveryQuery = useQuery({
    queryKey: ['order-delivery', id],
    queryFn: () => deliveryApi.forOrder(id),
    retry: false,
    enabled: !!query.data && query.data.fulfilmentMethod === 'MOMORIDE_DELIVERY',
  });

  const [fulfilmentChoice, setFulfilmentChoice] = useState<FulfilmentOption | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [fulfilmentError, setFulfilmentError] = useState<string | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);

  const saveFulfilment = useMutation({
    mutationFn: () => marketApi.setOrderFulfilment(id, { fulfilmentMethod: fulfilmentChoice!, deliveryAddress: deliveryAddress.trim() || null }),
    onSuccess: () => {
      setFulfilmentError(null);
      queryClient.invalidateQueries({ queryKey: ['order', id] });
    },
    onError: (err) => setFulfilmentError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not set fulfilment'),
  });

  const requestDelivery = useMutation({
    mutationFn: () => deliveryApi.request({ orderId: id }),
    onSuccess: () => {
      setDeliveryError(null);
      queryClient.invalidateQueries({ queryKey: ['order-delivery', id] });
    },
    onError: (err) => setDeliveryError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not request delivery'),
  });

  const [statusError, setStatusError] = useState<string | null>(null);
  const updateStatus = useMutation({
    mutationFn: (status: string) => marketApi.updateOrderStatus(id, status),
    onSuccess: () => {
      setStatusError(null);
      queryClient.invalidateQueries({ queryKey: ['order', id] });
    },
    onError: (err) => setStatusError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not update order status'),
  });

  if (query.isLoading) return <LoadingState label="Loading order…" />;
  if (query.isError || !query.data) return <ErrorState message="We couldn't load this order." onRetry={query.refetch} error={query.error} />;

  const order = query.data;
  const isSeller = myBusinessQuery.data?.id === order.businessId;
  const isFood = order.kind === 'FOOD';

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Order Details', headerStyle: { backgroundColor: colors.paper } }} />

      <Card style={{ marginBottom: spacing[4] }}>
        <View style={styles.headerRow}>
          <Text style={styles.business}>{order.businessName}</Text>
        </View>
        <Text style={styles.meta}>Ordered {new Date(order.createdAt).toLocaleString()}</Text>
        <Text style={styles.meta}>Buyer: {order.buyerName}</Text>
      </Card>

      <DemoPaymentNotice kind="checkout" />
      <OrderStatusBlocks status={order.status} />

      {order.status === 'PAYMENT_PROCESSING' && !isSeller ? <ConsumerPaymentPanel orderId={order.id} /> : null}

      {isFood ? <FoodOrderSection order={order} isSeller={isSeller} delivery={deliveryQuery.data ?? null} /> : null}

      {/* PULA Food orders are decided and moved along from the kitchen queue, so the generic seller controls are hidden. */}
      {isSeller && !isFood && NEXT_ORDER_STATUSES[order.status].length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[4] }}>
          {NEXT_ORDER_STATUSES[order.status].map((status: OrderStatus) => (
            <Button
              key={status}
              label={`Mark as ${ORDER_STATUS_LABELS[status]}`}
              onPress={() => updateStatus.mutate(status)}
              loading={updateStatus.isPending}
              variant="secondary"
              size="md"
            />
          ))}
        </View>
      ) : null}
      {statusError ? <Text style={styles.error}>{statusError}</Text> : null}

      <Text style={styles.sectionTitle}>Items</Text>
      <Card style={{ marginBottom: spacing[4] }}>
        {order.items.map((item, index) => (
          <View key={`${item.productId}-${index}`} style={[styles.itemRow, index > 0 && styles.itemRowBorder]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.productName}</Text>
              {item.modifiers && item.modifiers.length > 0 ? <Text style={styles.itemMeta}>{item.modifiers.map((m) => m.name).join(', ')}</Text> : null}
              <Text style={styles.itemMeta}>
                {item.quantity} × {formatMoney(item.unitPrice, order.currency)}
              </Text>
            </View>
            <MoneyDisplay amount={item.lineTotal} currency={order.currency} size="sm" />
          </View>
        ))}
      </Card>

      <Card>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Subtotal</Text>
          <MoneyDisplay amount={order.subtotal} currency={order.currency} size="sm" />
        </View>
        {isFood && order.deliveryFee != null && order.deliveryFee > 0 ? (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Delivery fee</Text>
            <MoneyDisplay amount={order.deliveryFee} currency={order.currency} size="sm" />
          </View>
        ) : null}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabelBold}>Total</Text>
          <MoneyDisplay amount={order.total} currency={order.currency} size="lg" />
        </View>
      </Card>

      {order.fulfilmentMethod === 'MOMORIDE_DELIVERY' && !isFood ? (
        <Card style={{ marginTop: spacing[4] }}>
          <Text style={styles.sectionTitle}>Delivery</Text>
          {deliveryQuery.data ? (
            <View>
              <Text style={styles.deliveryStatus}>{DELIVERY_STATUS_LABELS[deliveryQuery.data.status]}</Text>
              {deliveryQuery.data.driverName ? <Text style={styles.meta}>Driver: {deliveryQuery.data.driverName}</Text> : null}
              <Text style={styles.meta}>
                {deliveryQuery.data.pickupLocation} → {deliveryQuery.data.dropoffLocation}
              </Text>
            </View>
          ) : isSeller ? (
            <Button
              label={requestDelivery.isPending ? 'Requesting…' : 'Request PULA Ride delivery'}
              onPress={() => requestDelivery.mutate()}
              loading={requestDelivery.isPending}
              variant="secondary"
            />
          ) : (
            <Text style={styles.meta}>The seller hasn't requested delivery yet.</Text>
          )}
          {deliveryError ? <Text style={styles.error}>{deliveryError}</Text> : null}
        </Card>
      ) : null}

      {isSeller && !order.fulfilmentMethod && !isFood ? (
        <Card style={{ marginTop: spacing[4] }}>
          <Text style={styles.sectionTitle}>How will this be fulfilled?</Text>
          <View style={styles.chipRow}>
            {FULFILMENT_CHOICES.map((opt) => (
              <Pressable accessibilityRole="button"
                key={opt}
                style={[styles.chip, fulfilmentChoice === opt && styles.chipSelected]}
                onPress={() => setFulfilmentChoice(opt)}
              >
                <Text style={[styles.chipText, fulfilmentChoice === opt && styles.chipTextSelected]}>
                  {FULFILMENT_OPTION_LABELS[opt]}
                </Text>
              </Pressable>
            ))}
          </View>
          {(fulfilmentChoice === 'SELLER_DELIVERY' || fulfilmentChoice === 'MOMORIDE_DELIVERY') && (
            <TextInput accessibilityLabel="Delivery address"
              style={styles.input}
              value={deliveryAddress}
              onChangeText={setDeliveryAddress}
              placeholder="Delivery address"
              placeholderTextColor={colors.muted2}
            />
          )}
          <Button
            label={saveFulfilment.isPending ? 'Saving…' : 'Save'}
            onPress={() => saveFulfilment.mutate()}
            disabled={!fulfilmentChoice}
            loading={saveFulfilment.isPending}
            style={{ marginTop: spacing[3] }}
          />
          {fulfilmentError ? <Text style={styles.error}>{fulfilmentError}</Text> : null}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  business: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  meta: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[1],
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing[2],
  },
  itemRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  itemName: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
  },
  itemMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing[1],
  },
  totalLabel: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  totalLabelBold: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
  },
  deliveryStatus: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[1],
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginBottom: spacing[3],
  },
  chip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipSelected: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  chipText: {
    fontSize: fontSize.xs,
    color: colors.ink,
  },
  chipTextSelected: {
    color: colors.white,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.paper,
    color: colors.ink,
    marginBottom: spacing[3],
  },
});
