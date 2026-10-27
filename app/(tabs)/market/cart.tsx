import { clearActiveSaveToBuy, getActiveSaveToBuy } from '../../../services/saveToBuyContext';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { PaymentConfirmation } from '../../../components/ConfirmDialog';
import { formatMoney, MoneyDisplay } from '../../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { ApiError, NetworkError } from '../../../lib/apiClient';
import { foodApi } from '../../../services/foodApi';
import { marketApi } from '../../../services/marketApi';
import type { CartItemResponse } from '../../../types/api';
import { DemoPaymentNotice } from '../../../components/DemoPaymentNotice';
import { RetailBranchPicker } from '../../../components/RetailBranchPicker';

export default function CartScreen() {
  const queryClient = useQueryClient();
  const cartQuery = useQuery({ queryKey: ['cart'], queryFn: marketApi.cart });
  const [checkoutBusiness, setCheckoutBusiness] = useState<{ id: string; name: string; total: number; currency: string; idempotencyKey: string; method: 'default' | 'wallet' } | null>(
    null,
  );
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  // Non-food sellers with branches: which branch fills each seller's order ('' = the seller's main stock, as before).
  const [branchChoice, setBranchChoice] = useState<Record<string, string>>({});
  const [branchTotal, setBranchTotal] = useState<Record<string, number | null>>({});
  const walletEnabled = useQuery({ queryKey: ['wallet-checkout-enabled'], queryFn: () => marketApi.walletCheckoutEnabled(), staleTime: 60_000 }).data === true;

  const updateQty = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) => marketApi.updateCartItem(itemId, { quantity }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });
  const removeItem = useMutation({
    mutationFn: (itemId: string) => marketApi.removeCartItem(itemId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });
  const checkout = useMutation({
    mutationFn: async ({ businessId, idempotencyKey, method, branchId, expectedTotal }: { businessId: string; idempotencyKey: string; method: 'default' | 'wallet'; branchId?: string; expectedTotal?: number | null }) => {
      // "wallet" creates an order to be paid from the SIMULATED demo wallet on the order screen; nothing is charged here.
      if (method === 'wallet') {
        const s = await marketApi.checkoutWallet({ businessId, branchId: branchId || undefined, expectedTotal: branchId ? expectedTotal : undefined, saveToBuyRequestId: getActiveSaveToBuy('RETAIL', 'FOOD')?.id }, idempotencyKey);
        return { id: s.orderId };
      }
      // The server decides which checkout is active: Paystack hosted checkout or the original one.
      const cfg = await marketApi.marketPaymentsConfig().catch(() => ({ consumerCheckout: 'legacy' }));
      if (cfg.consumerCheckout === 'paystack') {
        const s = await marketApi.checkoutPaystack({ businessId, branchId: branchId || undefined, expectedTotal: branchId ? expectedTotal : undefined, saveToBuyRequestId: getActiveSaveToBuy('RETAIL', 'FOOD')?.id }, idempotencyKey);
        return { id: s.orderId };
      }
      return marketApi.checkout({ businessId, branchId: branchId || undefined, expectedTotal: branchId ? expectedTotal : undefined, saveToBuyRequestId: getActiveSaveToBuy('RETAIL', 'FOOD')?.id }, idempotencyKey);
    },
    onSuccess: (order, vars) => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      clearActiveSaveToBuy();
      setCheckoutBusiness(null);
      // A wallet order still has to be paid: take the buyer straight to the screen that does that.
      if (vars.method === 'wallet') router.replace(`/order/${order.id}`);
      else router.replace(`/(tabs)/market/orders?justPlaced=${order.id}`);
    },
    onError: (err) => {
      if (err instanceof ApiError || err instanceof NetworkError) setCheckoutError(err.message);
      else setCheckoutError('Checkout failed. Please try again.');
    },
  });

  // Backend checkout is scoped to one business per order — group cart items by
  // business so each group gets its own "Checkout" button and confirmation.
  const groups = useMemo(() => {
    const items = cartQuery.data?.items ?? [];
    const byBusiness = new Map<string, { name: string; items: CartItemResponse[]; total: number; currency: string }>();
    for (const item of items) {
      const key = item.product.businessId;
      const existing = byBusiness.get(key);
      if (existing) {
        existing.items.push(item);
        existing.total += item.lineTotal;
      } else {
        byBusiness.set(key, {
          name: item.product.businessName,
          items: [item],
          total: item.lineTotal,
          currency: item.product.currency,
        });
      }
    }
    return Array.from(byBusiness.entries()).map(([businessId, g]) => ({ businessId, ...g }));
  }, [cartQuery.data]);

  if (cartQuery.isLoading) return <LoadingState label="Loading your cart…" />;
  if (cartQuery.isError) return <ErrorState message="We couldn't load your cart." onRetry={cartQuery.refetch} error={cartQuery.error} />;

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Cart', headerStyle: { backgroundColor: colors.paper } }} />

      {groups.length === 0 ? (
        <EmptyState title="Your cart is empty" description="Browse the market to add products." actionLabel="Go to Market" onAction={() => router.push('/(tabs)/market')} />
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <DemoPaymentNotice kind="checkout" />
          {groups.map((group) => (
            <Card key={group.businessId} style={{ marginBottom: spacing[4] }}>
              <Text style={styles.businessName}>{group.name}</Text>

              {group.items.map((item) => (
                <View key={item.id} style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {item.product.name}
                    </Text>
                    {item.modifiers && item.modifiers.length > 0 ? (
                      <Text style={styles.itemUnitPrice}>
                        {item.modifiers.map((m) => (m.priceDelta > 0 ? `${m.name} +${formatMoney(m.priceDelta, item.product.currency)}` : m.name)).join(', ')}
                      </Text>
                    ) : null}
                    <Text style={styles.itemUnitPrice}>{formatMoney(item.product.price, item.product.currency)} each</Text>
                  </View>

                  <View style={styles.qtyControls}>
                    <Pressable accessibilityRole="button"
                      onPress={() => (item.quantity <= 1 ? removeItem.mutate(item.id) : updateQty.mutate({ itemId: item.id, quantity: item.quantity - 1 }))}
                      style={styles.qtyButton}
                    >
                      <Text style={styles.qtyButtonText}>−</Text>
                    </Pressable>
                    <Text style={styles.qtyValue}>{item.quantity}</Text>
                    <Pressable accessibilityRole="button" onPress={() => updateQty.mutate({ itemId: item.id, quantity: item.quantity + 1 })} style={styles.qtyButton}>
                      <Text style={styles.qtyButtonText}>＋</Text>
                    </Pressable>
                  </View>

                  <MoneyDisplay amount={item.lineTotal} currency={item.product.currency} size="sm" style={{ marginLeft: spacing[3] }} />
                </View>
              ))}

              <RetailBranchPicker businessId={group.businessId} items={group.items.map((it) => ({ productId: it.product.id, quantity: it.quantity }))}
                value={branchChoice[group.businessId] ?? ''} onChange={(v, t) => { setBranchChoice((c) => ({ ...c, [group.businessId]: v })); setBranchTotal((c) => ({ ...c, [group.businessId]: t })); }} />
              <View style={styles.groupFooter}>
                <Text style={styles.groupTotalLabel}>Subtotal</Text>
                <MoneyDisplay amount={group.total} currency={group.currency} size="md" />
              </View>

              <CheckoutAction
                businessId={group.businessId}
                name={group.name}
                onWallet={walletEnabled ? () =>
                  setCheckoutBusiness({
                    id: group.businessId,
                    name: group.name,
                    total: branchChoice[group.businessId] && branchTotal[group.businessId] != null ? (branchTotal[group.businessId] as number) : group.total,
                    currency: group.currency,
                    idempotencyKey: `checkout-wallet-${group.businessId}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                    method: 'wallet',
                  }) : undefined}
                onGeneric={() =>
                  setCheckoutBusiness({
                    id: group.businessId,
                    name: group.name,
                    total: branchChoice[group.businessId] && branchTotal[group.businessId] != null ? (branchTotal[group.businessId] as number) : group.total,
                    currency: group.currency,
                    // Generated once per attempt sequence — reused across any
                    // retry of the SAME confirmed tap, never regenerated on
                    // retry, so the backend's Idempotency-Key can actually do
                    // its job of preventing a duplicate order.
                    idempotencyKey: `checkout-${group.businessId}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                    method: 'default',
                  })
                }
              />
            </Card>
          ))}
        </ScrollView>
      )}

      <PaymentConfirmation
        visible={!!checkoutBusiness}
        actionTitle="Checkout"
        lines={checkoutBusiness ? [{ label: 'Seller', value: checkoutBusiness.name }, ...(checkoutBusiness.method === 'wallet' ? [{ label: 'Next step', value: 'Pay from your demo wallet (simulated)' }] : [])] : []}
        amount={checkoutBusiness?.total ?? 0}
        currency={checkoutBusiness?.currency ?? ''}
        loading={checkout.isPending}
        onConfirm={() => checkoutBusiness && checkout.mutate({ businessId: checkoutBusiness.id, idempotencyKey: checkoutBusiness.idempotencyKey, method: checkoutBusiness.method, branchId: branchChoice[checkoutBusiness.id], expectedTotal: branchTotal[checkoutBusiness.id] })}
        onCancel={() => setCheckoutBusiness(null)}
      />

      {checkoutError ? <Text style={styles.checkoutError}>{checkoutError}</Text> : null}
    </View>
  );
}

/**
 * PULA Food: a food seller needs a collection/delivery choice (and a branch, if it has several), so its
 * checkout has its own screen. A restaurant's public page exists only for food businesses, so a failed
 * lookup means an ordinary seller and the original checkout is used unchanged.
 */
function CheckoutAction({ businessId, name, onGeneric, onWallet }: { businessId: string; name: string; onGeneric: () => void; onWallet?: () => void }) {
  const restaurant = useQuery({ queryKey: ['restaurant', businessId], queryFn: () => foodApi.restaurant(businessId), retry: false });
  if (restaurant.isLoading) {
    return <Button label="Checking seller…" onPress={() => undefined} disabled fullWidth style={{ marginTop: spacing[3] }} />;
  }
  if (restaurant.data) {
    return (
      <Button
        label="Choose collection or delivery"
        onPress={() => router.push(`/market/food/checkout?businessId=${businessId}`)}
        fullWidth
        style={{ marginTop: spacing[3] }}
      />
    );
  }
  return (
    <View>
      <Button label={`Checkout with ${name}`} onPress={onGeneric} fullWidth style={{ marginTop: spacing[3] }} />
      {onWallet && <Button label="Pay with demo wallet" onPress={onWallet} variant="secondary" fullWidth style={{ marginTop: spacing[2] }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  businessName: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  itemName: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
  },
  itemUnitPrice: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  qtyButton: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.cardSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyButtonText: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
  },
  qtyValue: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
    minWidth: 18,
    textAlign: 'center',
  },
  groupFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing[3],
  },
  groupTotalLabel: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  checkoutError: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    textAlign: 'center',
    padding: spacing[3],
  },
});
