import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { QrImage, LabeledInput, SimulatedBanner } from '../../components/wallet/shared';
import { RequestRow, StatusPill, formatWhen } from '../../components/wallet/rows';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { useGuard } from '../../lib/useGuard';
import { describeWalletError, parseAmountInput, requestStatusLabel, requestStatusTone } from '../../lib/walletLogic';
import { walletErrorOf, type WalletScope } from '../../services/walletApi';
import { useWalletScope } from '../../lib/useWalletScope';
import type { PaymentRequest } from '../../types/wallet';

const EXPIRY = [{ label: '15 min', m: 15 }, { label: '1 hour', m: 60 }, { label: '24 hours', m: 1440 }, { label: '7 days', m: 10080 }];

export default function RequestScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const sc = useWalletScope();
  const scope0 = sc.scope;
  const overview = useQuery({ queryKey: ['wallet', 'overview', scope0?.key], queryFn: () => (scope0 as WalletScope).overview(), enabled: !!scope0 });
  const [box, setBox] = useState<'outgoing' | 'incoming'>('outgoing');
  const list = useQuery({ queryKey: ['wallet', 'requests', scope0?.key, box], queryFn: () => (scope0 as WalletScope).requests(box), enabled: !!scope0 });
  const [amountText, setAmountText] = useState('');
  const [purpose, setPurpose] = useState('');
  const [payer, setPayer] = useState('');
  const [minutes, setMinutes] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<PaymentRequest | null>(null);
  const [cancelling, setCancelling] = useState<PaymentRequest | null>(null);
  const create = useGuard();
  const cancel = useGuard();

  if (sc.loading || overview.isLoading) return <LoadingState />;
  if (sc.failed || overview.isError || !overview.data || !scope0) return <ErrorState message="Could not load this wallet." onRetry={() => { sc.retry(); overview.refetch(); }} />;
  if (!scope0.permissions.includes('REQUEST')) return <ErrorState message="Your role on this wallet does not allow requesting payments." />;
  const w = overview.data;
  const scope: WalletScope = scope0;

  async function submit() {
    const p = parseAmountInput(amountText, w.limits.transferMax);
    if (!p.ok) { setError(p.error); return; }
    if (!purpose.trim()) { setError('Say what the payment is for'); return; }
    setError(null);
    await create.run(async () => {
      try {
        setCreated(await scope.createRequest(p.value, purpose.trim(), payer.trim() || undefined, minutes));
        setAmountText(''); setPurpose(''); setPayer('');
        await qc.invalidateQueries({ queryKey: ['wallet', 'requests'] });
      } catch (e) { setError(describeWalletError(walletErrorOf(e))); }
    });
  }
  async function doCancel() {
    if (!cancelling) return;
    await cancel.run(async () => {
      try {
        const r = await scope.cancelRequest(cancelling.requestId);
        if (created?.requestId === r.requestId) setCreated(r);
        await qc.invalidateQueries({ queryKey: ['wallet', 'requests'] });
      } catch (e) { setError(describeWalletError(walletErrorOf(e))); }
      setCancelling(null);
    });
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Request a payment', headerStyle: { backgroundColor: colors.paper } }} />
      <SimulatedBanner compact />
      <Card>
        <LabeledInput label={`Amount (${w.currency})`} keyboardType="decimal-pad" value={amountText} onChangeText={setAmountText} />
        <LabeledInput label="What is it for?" maxLength={140} value={purpose} onChangeText={setPurpose} autoCapitalize="sentences" />
        <LabeledInput label="Only this wallet may pay (optional)" placeholder="PW-XXXXXXXXXX" value={payer} onChangeText={setPayer} hint="Leave empty to let anyone who has the code pay it." />
        <Text style={styles.label}>Valid for</Text>
        <View style={styles.chips}>
          {EXPIRY.map((o) => (
            <Button key={o.m} label={o.label} variant={minutes === o.m ? 'primary' : 'ghost'} onPress={() => setMinutes(o.m)} />
          ))}
        </View>
        {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
        <Button label="Create request" loading={create.loading} onPress={submit} />
      </Card>

      {created ? (
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>Share this request</Text>
            <StatusPill label={requestStatusLabel(created.status)} tone={requestStatusTone(created.status)} />
          </View>
          <Text style={styles.body}>{formatMoney(Number(created.amount), created.currency)} for “{created.purpose}” (simulated). Expires {formatWhen(created.expiresAt)}.</Text>
          {created.code && created.status === 'OPEN' ? (
            <>
              <QrImage value={created.code} />
              <Text style={styles.hint}>Scanning or pasting this code only opens the request for review. The payer must confirm before anything moves.</Text>
              <Text selectable style={styles.code}>{created.code}</Text>
            </>
          ) : null}
          {created.status === 'PAID' ? <Text style={styles.success}>Paid (simulated). Reference {created.transactionReference}</Text> : null}
          {created.canCancel ? <Button label="Cancel request" variant="danger" onPress={() => setCancelling(created)} /> : null}
        </Card>
      ) : null}

      <View style={styles.chips}>
        <Button label={scope.kind === 'business' ? 'Business requests' : 'Requests I made'} variant={box === 'outgoing' ? 'primary' : 'ghost'} onPress={() => setBox('outgoing')} />
        {scope.kind === 'personal' ? <Button label="Requests for me" variant={box === 'incoming' ? 'primary' : 'ghost'} onPress={() => setBox('incoming')} /> : null}
      </View>
      <Card>
        {list.isLoading ? <LoadingState /> : list.isError ? <ErrorState message="Could not load requests." onRetry={() => list.refetch()} />
          : list.data && list.data.items.length > 0
            ? list.data.items.map((r) => (
              <RequestRow key={r.requestId} r={r} onCancel={setCancelling}
                onReview={(x) => router.push({ pathname: '/wallet/pay', params: { code: x.code ?? '' } })} />))
            : <Text style={styles.hint}>{box === 'outgoing' ? 'No requests yet. Create one above.' : 'Nothing is waiting for you.'}</Text>}
      </Card>

      <ConfirmDialog visible={!!cancelling} destructive title="Cancel this request?"
        message={cancelling ? `${formatMoney(Number(cancelling.amount), cancelling.currency)} for ${cancelling.purpose}` : ''}
        confirmLabel="Cancel request" cancelLabel="Keep it" loading={cancel.loading} onConfirm={doCancel} onCancel={() => setCancelling(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink, marginBottom: spacing[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[3] },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  body: { color: colors.ink, fontSize: fontSize.base, marginTop: spacing[2] },
  hint: { color: colors.muted, fontSize: fontSize.xs },
  code: { fontSize: fontSize.xs, color: colors.ink, backgroundColor: colors.cardSunken, padding: spacing[2], borderRadius: radius.sm, marginVertical: spacing[2] },
  success: { color: colors.successStrong, marginVertical: spacing[2] },
  errorText: { color: colors.dangerStrong, marginBottom: spacing[2] },
});
