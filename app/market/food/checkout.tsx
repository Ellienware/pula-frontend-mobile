import { clearActiveSaveToBuy, getActiveSaveToBuy } from '../../../services/saveToBuyContext';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, PageHeader } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { PaymentConfirmation } from '../../../components/ConfirmDialog';
import { formatMoney } from '../../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { ApiError, NetworkError } from '../../../lib/apiClient';
import { foodApi } from '../../../services/foodApi';
import { marketApi } from '../../../services/marketApi';
import type { CheckoutRequest } from '../../../types/api';
import type { FulfilmentOption } from '../../../types/enums';
import type { CheckoutQuote } from '../../../types/food';
import { DemoPaymentNotice } from '../../../components/DemoPaymentNotice';

const CHOICES: FulfilmentOption[] = ['CUSTOMER_PICKUP', 'MOMORIDE_DELIVERY', 'SELLER_DELIVERY', 'SUPPORTED_PARTNER_DELIVERY'];
const labelFor = (o: FulfilmentOption) =>
  o === 'CUSTOMER_PICKUP' ? 'Collection' : o === 'MOMORIDE_DELIVERY' ? 'PULA Ride delivery' : o === 'SELLER_DELIVERY' ? "Restaurant's own riders" : 'Partner delivery';

/**
 * Food checkout: choose branch and collection/delivery, review the FULL total (items, extras,
 * delivery fee) priced by the server, then confirm. Delivery chosen here is the customer's request:
 * once the restaurant has accepted, prepared and marked the order ready, PULA starts driver
 * matching by itself — there is nothing more to request later. The app never computes a total: the
 * amount confirmed is the one the server quoted, and if it changes the server refuses the order.
 */
export default function FoodCheckoutScreen() {
  const { businessId } = useLocalSearchParams<{ businessId: string }>();
  const queryClient = useQueryClient();
  const restaurantQuery = useQuery({ queryKey: ['restaurant', businessId], queryFn: () => foodApi.restaurant(businessId) });

  const [branchId, setBranchId] = useState('');
  const [fulfilment, setFulfilment] = useState<FulfilmentOption | ''>('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [method, setMethod] = useState<'default' | 'wallet'>('default');
  const walletEnabled = useQuery({ queryKey: ['wallet-checkout-enabled'], queryFn: () => marketApi.walletCheckoutEnabled(), staleTime: 60_000 }).data === true;
  const [error, setError] = useState<string | null>(null);

  const r = restaurantQuery.data;
  const branches = r?.branches ?? [];
  const openBranches = branches.filter((b) => b.open);
  const needsBranch = branches.length > 0;
  const branch = branches.find((b) => b.id === branchId);

  useEffect(() => {
    if (needsBranch && !branchId && openBranches.length === 1) setBranchId(openBranches[0].id);
  }, [needsBranch, branchId, openBranches.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const offered = useMemo(() => {
    if (!r) return [] as FulfilmentOption[];
    const opts = branch && branch.fulfilmentOptions.length > 0 ? branch.fulfilmentOptions : r.fulfilmentOptions;
    return CHOICES.filter((o) => opts.includes(o));
  }, [r, branch]);

  const needsAddress = fulfilment !== '' && fulfilment !== 'CUSTOMER_PICKUP';

  // Any change to the choices invalidates a quote the customer was looking at.
  useEffect(() => { setQuote(null); setError(null); }, [branchId, fulfilment, address, note]);
  useEffect(() => { if (fulfilment && !offered.includes(fulfilment)) setFulfilment(''); }, [offered, fulfilment]);

  const request: CheckoutRequest | null = fulfilment
    ? {
        businessId,
        branchId: needsBranch ? branchId || null : null,
        fulfilmentMethod: fulfilment,
        deliveryAddress: needsAddress ? address.trim() : null,
        customerNote: note.trim() || null,
      }
    : null;
  const ready = !!request && (!needsBranch || !!branchId) && (!needsAddress || address.trim().length > 4);

  const getQuote = useMutation({
    mutationFn: () => foodApi.quote(request as CheckoutRequest),
    onSuccess: (q) => {
      setQuote(q);
      setError(null);
      // One key per reviewed quote: reused for the SAME confirmed order, so a retry can't create a second order.
      setIdempotencyKey(`checkout-${businessId}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    },
    onError: (e) => setError(e instanceof ApiError || e instanceof NetworkError ? e.message : 'Could not price your order'),
  });

  const place = useMutation({
    mutationFn: async () => {
      // The backend requires the total the customer reviewed; never place an order without one.
      if (!quote) throw new Error('Please review your total before paying.');
      const body: CheckoutRequest = {
        ...(request as CheckoutRequest),
        expectedTotal: quote.total,
        saveToBuyRequestId: getActiveSaveToBuy('FOOD')?.id,
      };
      // "wallet" creates an order to be paid from the SIMULATED demo wallet on the order screen; nothing is charged here.
      if (method === 'wallet') {
        const s = await marketApi.checkoutWallet(body, idempotencyKey);
        return { id: s.orderId };
      }
      // The server decides which checkout is active: Paystack hosted checkout or the original one.
      const cfg = await marketApi.marketPaymentsConfig().catch(() => ({ consumerCheckout: 'legacy' }));
      if (cfg.consumerCheckout === 'paystack') {
        const s = await marketApi.checkoutPaystack(body, idempotencyKey);
        return { id: s.orderId };
      }
      return marketApi.checkout(body, idempotencyKey);
    },
    onSuccess: (order) => {
      clearActiveSaveToBuy();
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      setConfirming(false);
      // A wallet order still has to be paid: take the buyer straight to the screen that does that.
      if (method === 'wallet') router.replace(`/order/${order.id}`);
      else router.replace(`/(tabs)/market/orders?justPlaced=${order.id}`);
    },
    onError: (e) => {
      setConfirming(false);
      setError(e instanceof ApiError || e instanceof NetworkError ? e.message : 'Checkout failed. Please try again.');
      setQuote(null); // the total may have changed: ask the customer to review again
    },
  });

  if (restaurantQuery.isLoading) return <LoadingState label="Loading…" />;
  if (restaurantQuery.isError || !r) return <ErrorState message="We couldn't load this restaurant." onRetry={restaurantQuery.refetch} error={restaurantQuery.error} />;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Checkout', headerStyle: { backgroundColor: colors.paper } }} />
      <PageHeader title={r.name} subtitle="Choose how you'd like it, then review your total." />
      <DemoPaymentNotice kind="checkout" />

      {!r.open ? <Text style={styles.error}>{r.name} is not taking orders right now ({r.closedReason}).</Text> : null}

      {needsBranch ? (
        <Card style={{ gap: spacing[2] }}>
          <Text style={styles.heading}>Branch</Text>
          <View style={styles.chipRow}>
            {branches.map((b) => (
              <Pressable accessibilityRole="button" key={b.id} disabled={!b.open} style={[styles.chip, branchId === b.id && styles.chipOn, !b.open && { opacity: 0.5 }]} onPress={() => setBranchId(b.id)}>
                <Text style={styles.chipText}>{b.name}{b.area ? ` · ${b.area}` : ''}{b.open ? '' : ' (closed)'}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      <Card style={{ gap: spacing[2] }}>
        <Text style={styles.heading}>How would you like it?</Text>
        {offered.length === 0 ? (
          <Text style={styles.muted}>{needsBranch && !branchId ? 'Choose a branch first.' : "This restaurant hasn't set up collection or delivery yet."}</Text>
        ) : null}
        {offered.map((o) => (
          <Pressable key={o} style={[styles.option, fulfilment === o && styles.optionOn]} onPress={() => setFulfilment(o)} accessibilityRole="radio" accessibilityState={{ checked: fulfilment === o }}>
            <Text style={styles.optionText}>{fulfilment === o ? '● ' : '○ '}{labelFor(o)}</Text>
            {o === 'MOMORIDE_DELIVERY' ? <Text style={styles.muted}>A PULA Ride driver is matched automatically once your food is ready.</Text> : null}
          </Pressable>
        ))}
        {needsAddress ? (
          <View style={{ gap: 4 }}>
            <Text style={styles.label}>Delivery address</Text>
            <TextInput accessibilityLabel="Street, suburb, any directions" style={styles.input} value={address} onChangeText={setAddress} placeholder="Street, suburb, any directions" placeholderTextColor={colors.muted2} />
          </View>
        ) : null}
        <View style={{ gap: 4 }}>
          <Text style={styles.label}>Note for the restaurant (optional)</Text>
          <TextInput accessibilityLabel="Note for the restaurant (optional)" style={styles.input} value={note} onChangeText={setNote} maxLength={500} placeholder="e.g. no onions" placeholderTextColor={colors.muted2} />
        </View>
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!quote ? (
        <Button label="Review full total" onPress={() => getQuote.mutate()} loading={getQuote.isPending} disabled={!ready || !r.open} fullWidth />
      ) : (
        <Card style={{ gap: spacing[2] }}>
          <Text style={styles.heading}>Your order{quote.branchName ? ` · ${quote.branchName}` : ''}</Text>
          {quote.lines.map((l, i) => (
            <View key={`${l.productId}-${i}`} style={styles.totalRow}>
              <Text style={[styles.fact, { flex: 1 }]}>
                {l.quantity} × {l.name}
                {l.modifiers.length > 0 ? ` (${l.modifiers.map((m) => m.name).join(', ')})` : ''}
              </Text>
              <Text style={styles.fact}>{formatMoney(l.lineTotal, quote.currency)}</Text>
            </View>
          ))}
          <View style={styles.totalRow}><Text style={styles.fact}>Food total</Text><Text style={styles.fact}>{formatMoney(quote.subtotal, quote.currency)}</Text></View>
          <View style={styles.totalRow}>
            <Text style={styles.fact}>{quote.fulfilmentMethod === 'CUSTOMER_PICKUP' ? 'Collection' : 'Delivery fee'}</Text>
            <Text style={styles.fact}>{quote.fulfilmentMethod === 'CUSTOMER_PICKUP' ? 'Free' : formatMoney(quote.deliveryFee, quote.currency)}</Text>
          </View>
          <View style={[styles.totalRow, styles.grand]}>
            <Text style={styles.grandText}>Total to pay</Text>
            <Text style={styles.grandText}>{formatMoney(quote.total, quote.currency)}</Text>
          </View>
          <Text style={styles.muted}>
            {quote.fulfilmentMethod === 'CUSTOMER_PICKUP'
              ? "You'll collect from the restaurant when it's ready."
              : `Delivering to ${quote.deliveryAddress}. The restaurant must accept your order first; if it doesn't respond in time you're refunded.`}
          </Text>
          <Button label={`Confirm order and pay ${formatMoney(quote.total, quote.currency)}`} onPress={() => { setMethod('default'); setConfirming(true); }} fullWidth />
          {walletEnabled && <Button label="Order and pay with demo wallet" onPress={() => { setMethod('wallet'); setConfirming(true); }} variant="secondary" fullWidth />}
          <Button label="Change details" onPress={() => setQuote(null)} variant="ghost" fullWidth />
        </Card>
      )}

      <PaymentConfirmation
        visible={confirming && !!quote}
        actionTitle="Confirm order"
        lines={quote ? [{ label: 'Restaurant', value: r.name }, { label: quote.fulfilmentMethod === 'CUSTOMER_PICKUP' ? 'Collection' : 'Delivery to', value: quote.fulfilmentMethod === 'CUSTOMER_PICKUP' ? quote.branchName ?? r.name : quote.deliveryAddress ?? '' }] : []}
        amount={quote?.total ?? 0}
        currency={quote?.currency ?? ''}
        loading={place.isPending}
        onConfirm={() => place.mutate()}
        onCancel={() => setConfirming(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[4] },
  heading: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.muted },
  fact: { fontSize: fontSize.sm, color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: 6, backgroundColor: colors.card },
  chipOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  chipText: { fontSize: fontSize.sm, color: colors.ink },
  option: { padding: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, gap: 2 },
  optionOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  optionText: { fontSize: fontSize.base, color: colors.ink, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing[3], paddingVertical: spacing[2], fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[3] },
  grand: { borderTopWidth: 1, borderTopColor: colors.lineStrong, paddingTop: spacing[2], marginTop: spacing[1] },
  grandText: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
});
