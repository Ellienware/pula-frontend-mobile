import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Badge, Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { MoneyDisplay } from '../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing, statusTone } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { marketApi } from '../../services/marketApi';
import type { OrderResponse } from '../../types/api';
import type { OrderStatus } from '../../types/enums';

// Mirrors OrderStatus.canTransitionTo in the backend — only the forward
// transitions a seller would actually trigger by hand (PAID onward; the
// PENDING_PAYMENT → PAYMENT_PROCESSING → PAID leg happens via the payment
// flow itself, not a seller tap).
const NEXT_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  PAID: { next: 'PROCESSING', label: 'Start Processing' },
  PROCESSING: { next: 'READY', label: 'Mark Ready' },
  READY: { next: 'COMPLETED', label: 'Mark Completed' },
};

export default function SellerOrdersScreen() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['orders-selling'], queryFn: () => marketApi.sellingOrders() });
  const [confirmingAdvance, setConfirmingAdvance] = useState<{ order: OrderResponse; next: OrderStatus; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const advance = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: OrderStatus }) => marketApi.updateOrderStatus(orderId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders-selling'] });
      setConfirmingAdvance(null);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not update this order.');
      setConfirmingAdvance(null);
    },
  });

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Orders to Fulfil', headerStyle: { backgroundColor: colors.paper } }} />

      {query.isLoading ? (
        <LoadingState label="Loading orders…" />
      ) : query.isError ? (
        <ErrorState message="We couldn't load your orders." onRetry={query.refetch} error={query.error} />
      ) : (query.data?.content ?? []).length === 0 ? (
        <EmptyState title="No orders yet" description="Orders placed with your business will show up here." />
      ) : (
        <FlatList
          data={query.data!.content}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: spacing[5], gap: spacing[3] }}
          renderItem={({ item }) => {
            const tone = statusTone(item.status);
            // PULA Food orders are accepted/rejected and moved along from the kitchen queue instead.
            const action = item.kind === 'FOOD' ? undefined : NEXT_STATUS[item.status];
            return (
              <Pressable accessibilityRole="button" onPress={() => router.push(`/order/${item.id}`)}>
                <Card>
                  <View style={styles.row}>
                    <Text style={styles.buyer} numberOfLines={1}>
                      {item.buyerName}
                    </Text>
                    <Badge label={item.status.replace(/_/g, ' ')} fg={tone.fg} bg={tone.bg} />
                  </View>
                  <Text style={styles.itemsSummary} numberOfLines={2}>
                    {item.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                  </Text>
                  <View style={styles.row}>
                    <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                    <MoneyDisplay amount={item.total} currency={item.currency} size="md" />
                  </View>
                  {item.kind === 'FOOD' ? (
                    <Button label="Open kitchen queue" onPress={() => router.push('/seller/food')} variant="secondary" size="md" style={{ marginTop: spacing[3] }} />
                  ) : null}
                  {action ? (
                    <Button
                      label={action.label}
                      onPress={() => setConfirmingAdvance({ order: item, next: action.next, label: action.label })}
                      size="md"
                      style={{ marginTop: spacing[3] }}
                    />
                  ) : null}
                </Card>
              </Pressable>
            );
          }}
        />
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <ConfirmDialog
        visible={!!confirmingAdvance}
        title={confirmingAdvance?.label ?? ''}
        message={confirmingAdvance ? `Move ${confirmingAdvance.order.buyerName}'s order to "${confirmingAdvance.next.replace(/_/g, ' ')}"?` : undefined}
        loading={advance.isPending}
        onConfirm={() => confirmingAdvance && advance.mutate({ orderId: confirmingAdvance.order.id, status: confirmingAdvance.next })}
        onCancel={() => setConfirmingAdvance(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  buyer: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  itemsSummary: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[2],
    marginBottom: spacing[2],
  },
  date: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    textAlign: 'center',
    padding: spacing[3],
  },
});
