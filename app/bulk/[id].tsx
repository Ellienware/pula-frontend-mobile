import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Badge, Card } from '../../components/Card';
import { formatMoney } from '../../components/MoneyDisplay';
import { ProgressBar } from '../../components/ProgressBar';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing, statusTone } from '../../constants/theme';
import { StatusPill } from '../../components/StatusPill';
import { humanise, paymentStatusLabel } from '../../lib/statusLabels';
import { bulkApi } from '../../services/bulkApi';
import { BULK_ALLOCATION_LABELS, BULK_GROUP_LABELS } from '../../types/bulk';
import type { BulkFulfilmentMethod, BulkQuote } from '../../types/bulk';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

function QuoteCard({ q }: { q: BulkQuote }) {
  return (
    <Card sunken>
      <Text style={styles.row}>Group would total {q.expectedAggregatePacks} packs{q.meetsMoq ? '' : ' (below the supplier minimum)'}.</Text>
      <Text style={styles.row}>
        Price per pack {formatMoney(q.pricePerPack, q.currency)}
        {q.discountPerPack > 0 ? ` (volume discount ${formatMoney(q.discountPerPack, q.currency)})` : ''}
      </Text>
      <Text style={styles.row}>Goods {formatMoney(q.subtotal, q.currency)} + delivery {formatMoney(q.deliveryFee, q.currency)} = {formatMoney(q.total, q.currency)}</Text>
      {q.nextTier && <Text style={styles.muted}>Another {q.packsToNextTier} pack(s) across the group unlocks {formatMoney(q.nextTier.pricePerPack, q.currency)} per pack.</Text>}
      <Text style={styles.muted}>Estimate only. The price is shown again when you confirm, and you are never charged more than you agree to.</Text>
    </Card>
  );
}

/** One bulk group: join, review the server's price, confirm, then track your own payment and delivery. */
export default function BulkGroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const detail = useQuery({
    queryKey: ['bulk-group', id],
    // refresh syncs payment/fulfilment from the real orders; a browser who is not involved just reads.
    queryFn: async () => { try { return await bulkApi.refresh(id); } catch { return await bulkApi.get(id); } },
  });
  const events = useQuery({ queryKey: ['bulk-events', id], queryFn: () => bulkApi.events(id), enabled: !!detail.data && detail.data.viewerRole !== 'BROWSER' });

  const [packs, setPacks] = useState('');
  const [method, setMethod] = useState<BulkFulfilmentMethod>('SELF_COLLECTION');
  const [address, setAddress] = useState('');
  const [quote, setQuote] = useState<BulkQuote | null>(null);
  const [agree, setAgree] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qty, setQty] = useState('');

  const g = detail.data?.group;
  const a = detail.data?.myAllocation ?? null;
  useEffect(() => { if (g) setMethod(g.allowSelfCollection ? 'SELF_COLLECTION' : g.allowSupplierDelivery ? 'WHOLESALER_DELIVERY' : 'PULA_RIDE_DELIVERY'); }, [g?.id]);
  useEffect(() => { if (a) setQty(String(a.requestedPacks)); }, [a?.requestedPacks]);
  useEffect(() => {
    const n = Number(packs);
    if (!g || !n || n < 1 || a) { setQuote(null); return; }
    const t = setTimeout(() => { bulkApi.quote(g.id, n, method).then(setQuote).catch(() => setQuote(null)); }, 300);
    return () => clearTimeout(t);
  }, [packs, method, g?.id, !!a]);

  const reload = () => { void qc.invalidateQueries({ queryKey: ['bulk-group', id] }); void qc.invalidateQueries({ queryKey: ['bulk-events', id] }); void qc.invalidateQueries({ queryKey: ['bulk-open'] }); void qc.invalidateQueries({ queryKey: ['bulk-mine'] }); void qc.invalidateQueries({ queryKey: ['bulk-purchases'] }); };
  const act = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onMutate: () => { setError(null); setNotice(null); },
    onError: (e) => setError(message(e)),
    onSettled: reload,
  });

  if (detail.isLoading) return <LoadingState />;
  if (detail.isError || !detail.data || !g) return <ErrorState message={message(detail.error)} onRetry={() => detail.refetch()} />;

  const canJoin = (g.status === 'OPEN' || g.status === 'TARGET_REACHED') && (!a || a.status === 'WITHDRAWN' || a.status === 'LAPSED');
  const canChange = !!a && ['OPEN', 'TARGET_REACHED', 'CONFIRMATION'].includes(g.status) && ['JOINED', 'CONFIRMED', 'PENDING_RECONFIRMATION'].includes(a.status);
  const needsConfirm = !!a && g.status === 'CONFIRMATION' && (a.status === 'JOINED' || a.status === 'PENDING_RECONFIRMATION');
  const tone = statusTone(g.status);

  async function confirm() {
    if (!a?.quote) return;
    try {
      const out = await bulkApi.confirm(g!.id, a.requestedPacks, a.quote.pricePerPack);
      if (!out.confirmed) {
        setAgree(false);
        setNotice(out.reason === 'PRICE_CHANGED'
          ? `The price changed to ${formatMoney(out.currentQuote.pricePerPack, out.currentQuote.currency)} per pack. Review it and confirm again.`
          : 'Your quantity changed. Review it and confirm again.');
      }
      reload();
    } catch (e) { setError(message(e)); }
  }

  return (
    <>
      <Stack.Screen options={{ title: g.name }} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={detail.isRefetching} onRefresh={() => reload()} />}>
        <DemoPaymentNotice kind="checkout" />
        {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        {notice && <Text style={styles.notice}>{notice}</Text>}

        <Card>
          <Text style={styles.h}>{g.name}</Text>
          <Badge label={BULK_GROUP_LABELS[g.status]} fg={tone.fg} bg={tone.bg} />
          <Text style={styles.muted}>{g.productName} · {g.supplierBusinessName} · ref {g.procurementReference}</Text>
          {g.description ? <Text style={styles.row}>{g.description}</Text> : null}
          <ProgressBar percent={g.targetPacks > 0 ? Math.min(100, (g.aggregatePacks / g.targetPacks) * 100) : 0} />
          <Text style={styles.row}>Group total {g.aggregatePacks} / target {g.targetPacks} · supplier minimum {g.moqPacks} · {g.participantCount} business(es)</Text>
          <Text style={styles.row}>Price now {formatMoney(g.currentPricePerPack, g.currency)} per pack (standard {formatMoney(g.basePricePerPack, g.currency)})</Text>
          {g.tiers.length > 0
            ? g.tiers.map((t) => <Text key={t.minPacks} style={styles.muted}>From {t.minPacks} packs: {formatMoney(t.pricePerPack, g.currency)}{g.aggregatePacks >= t.minPacks ? ' ✓' : ''}</Text>)
            : <Text style={styles.muted}>No volume discount is configured, so the price stays at the standard price.</Text>}
          {detail.data.finalPricePerPack != null && <Text style={styles.row}>Agreed price {formatMoney(detail.data.finalPricePerPack, g.currency)} per pack for {detail.data.finalAggregatePacks} pack(s).</Text>}
          {detail.data.supplierConfirmedPacks != null && <Text style={styles.row}>Supplier confirmed {detail.data.supplierConfirmedPacks} pack(s){detail.data.supplierReference ? ` · ref ${detail.data.supplierReference}` : ''}.</Text>}
          {detail.data.cancelReason ? <Text style={styles.error}>Cancelled: {detail.data.cancelReason}</Text> : null}
          <Text style={styles.muted}>Closes {new Date(g.deadline).toLocaleDateString()}. Combining orders does not make the businesses one entity or share any money.</Text>
        </Card>

        {canJoin && (
          <Card>
            <Text style={styles.h}>Join this group</Text>
            <Text style={styles.muted}>Joining only registers interest. Nothing is ordered or charged until you confirm and pay for your own share.</Text>
            <TextInput style={styles.input} keyboardType="number-pad" placeholder="How many packs?" value={packs} onChangeText={setPacks} accessibilityLabel="Packs wanted" />
            <View style={styles.rowWrap}>
              {g.allowSelfCollection && <Button label="I collect" variant={method === 'SELF_COLLECTION' ? 'primary' : 'ghost'} onPress={() => setMethod('SELF_COLLECTION')} />}
              {g.allowSupplierDelivery && <Button label="Supplier delivers" variant={method === 'WHOLESALER_DELIVERY' ? 'primary' : 'ghost'} onPress={() => setMethod('WHOLESALER_DELIVERY')} />}
              {g.allowPulaRide && <Button label="PULA Ride" variant={method === 'PULA_RIDE_DELIVERY' ? 'primary' : 'ghost'} onPress={() => setMethod('PULA_RIDE_DELIVERY')} />}
            </View>
            {method !== 'SELF_COLLECTION' && <TextInput style={styles.input} placeholder="Your delivery address" value={address} onChangeText={setAddress} accessibilityLabel="Delivery address" />}
            {g.collectionNote ? <Text style={styles.muted}>Collection: {g.collectionNote}</Text> : null}
            {quote && <QuoteCard q={quote} />}
            <Button label={`Join with ${Number(packs) || '…'} pack(s)`} disabled={!Number(packs) || act.isPending} loading={act.isPending}
              onPress={() => act.mutate(() => bulkApi.join(g.id, Number(packs), method, method === 'SELF_COLLECTION' ? undefined : address))} />
          </Card>
        )}

        {a && (
          <Card>
            <Text style={styles.h}>Your share</Text>
            <Badge label={BULK_ALLOCATION_LABELS[a.status]} fg={statusTone(a.status).fg} bg={statusTone(a.status).bg} />
            <Text style={styles.row}>
              Requested {a.requestedPacks}{a.confirmedPacks != null ? ` · confirmed ${a.confirmedPacks}` : ''}
              {a.allocatedPacks != null && a.allocatedPacks !== a.confirmedPacks ? ` · supplier allocated ${a.allocatedPacks}` : ''}
            </Text>
            {a.status === 'PENDING_RECONFIRMATION' && <Text style={styles.warn}>Something changed. You will not be charged more than you agreed unless you confirm again.</Text>}
            {a.quote && canChange && <QuoteCard q={a.quote} />}

            {a.total != null && (
              <Card sunken>
                <Text style={styles.row}>Price per pack {formatMoney(a.pricePerPack ?? 0, a.currency)}{(a.discountPerPack ?? 0) > 0 ? ` (discount ${formatMoney(a.discountPerPack ?? 0, a.currency)})` : ''}</Text>
                <Text style={styles.row}>Goods {formatMoney(a.subtotal ?? 0, a.currency)} + delivery {formatMoney(a.deliveryFee ?? 0, a.currency)}</Text>
                <Text style={styles.h}>You pay {formatMoney(a.total, a.currency)}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[3], marginVertical: spacing[1] }}>
                  <Text style={styles.row}>Payment</Text>
                  <StatusPill status={paymentStatusLabel(a.paymentStatus)} />
                </View>
                {a.fulfilmentStatus ? <Text style={styles.row}>Supplier order: {humanise(a.fulfilmentStatus)}</Text> : null}
                {a.paymentSimulated && <Text style={styles.warn}>SIMULATED payment: no real money moves.</Text>}
                <Text style={styles.muted}>You pay only your own share. Another business paying does not pay yours.</Text>
                {a.status === 'ORDERED' && <Button label="Pay your share" onPress={() => router.push('/market/stock-orders')} />}
                {a.stockOrderId && a.status !== 'ORDERED' && <Button label="Order & receipt" variant="ghost" onPress={() => router.push('/market/stock-orders')} />}
              </Card>
            )}
            {a.shortagePacks > 0 && <Text style={styles.warn}>The supplier could not supply everything: you are short {a.shortagePacks} pack(s), shared pro-rata with the other businesses.</Text>}
            {a.refundDueAmount > 0 && <Text style={styles.warn}>{formatMoney(a.refundDueAmount, a.currency)} is owed back to you. Refunds are handled manually and have not been paid yet.</Text>}

            {needsConfirm && a.quote && (
              <Card sunken>
                <View style={styles.rowWrap}>
                  <Switch value={agree} onValueChange={setAgree} accessibilityLabel="I agree" />
                  <Text style={[styles.row, { flex: 1 }]}>I agree to buy {a.requestedPacks} pack(s) for no more than {formatMoney(a.quote.pricePerPack, a.quote.currency)} each ({formatMoney(a.quote.total, a.quote.currency)} in total), paid by my business only.</Text>
                </View>
                <Button label="Confirm my share" disabled={!agree || act.isPending} loading={act.isPending} onPress={() => void confirm()} />
              </Card>
            )}

            {canChange && (
              <View style={{ gap: spacing[2] }}>
                <TextInput style={styles.input} keyboardType="number-pad" value={qty} onChangeText={setQty} accessibilityLabel="Change quantity" />
                <Button label="Update quantity (you will confirm again)" variant="secondary" disabled={!Number(qty) || Number(qty) === a.requestedPacks || act.isPending}
                  onPress={() => act.mutate(() => bulkApi.updateAllocation(g.id, Number(qty)))} />
                <Button label="Withdraw" variant="danger" disabled={act.isPending}
                  onPress={() => Alert.alert('Withdraw from this group?', 'You have not paid anything yet.', [{ text: 'Keep', style: 'cancel' }, { text: 'Withdraw', style: 'destructive', onPress: () => act.mutate(() => bulkApi.withdraw(g.id)) }])} />
              </View>
            )}
            {a.status === 'ORDERED' && (
              <Button label="Cancel my unpaid share" variant="danger" disabled={act.isPending}
                onPress={() => Alert.alert('Cancel your unpaid share?', 'The others keep their price; the organiser decides whether to proceed.', [{ text: 'Keep', style: 'cancel' }, { text: 'Cancel share', style: 'destructive', onPress: () => act.mutate(() => bulkApi.withdraw(g.id)) }])} />
            )}
            {a.status === 'PAID' && ['READY_FOR_COLLECTION', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(a.fulfilmentStatus ?? '') && (
              <View style={{ gap: spacing[2] }}>
                <Text style={styles.muted}>Something wrong with the goods? Record a claim; it is reviewed, not refunded automatically.</Text>
                <Button label="Report 1 damaged pack" variant="secondary" disabled={act.isPending} onPress={() => act.mutate(() => bulkApi.reportIssue(g.id, 'DAMAGED', 1))} />
                <Button label="Report 1 missing pack" variant="secondary" disabled={act.isPending} onPress={() => act.mutate(() => bulkApi.reportIssue(g.id, 'MISSING', 1))} />
              </View>
            )}
          </Card>
        )}

        {detail.data.viewerRole === 'CREATOR' && <Card><Text style={styles.muted}>You organise this group. Opening, confirming, finalising and cancelling are done on the web app.</Text></Card>}
        {detail.data.viewerRole === 'SUPPLIER' && <Card><Text style={styles.muted}>You supply this group. Confirming the combined order and shortages are done on the web app.</Text></Card>}

        {events.data && events.data.content.length > 0 && (
          <Card>
            <Text style={styles.h}>History</Text>
            {events.data.content.map((e) => <Text key={e.id} style={styles.muted}>{new Date(e.createdAt).toLocaleString()} — {e.message ?? e.type}</Text>)}
          </Card>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3] },
  h: { fontSize: fontSize.lg, fontWeight: '700' },
  row: { fontSize: fontSize.md },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], alignItems: 'center' },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  warn: { fontSize: fontSize.sm, color: colors.warning },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  notice: { fontSize: fontSize.sm, color: colors.info },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: spacing[3], fontSize: fontSize.md },
});
