import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { LabeledInput, SimulatedBanner } from '../../components/wallet/shared';
import { TransactionRow } from '../../components/wallet/rows';
import { colors, fontSize, spacing } from '../../constants/theme';
import { AttemptKey } from '../../lib/attemptKey';
import { useGuard } from '../../lib/useGuard';
import { describeWalletError, newIdempotencyKey, parseAmountInput, roleDescription } from '../../lib/walletLogic';
import { walletErrorOf, type WalletScope } from '../../services/walletApi';
import { useWalletScope } from '../../lib/useWalletScope';
import type { WalletTransaction } from '../../types/wallet';

type Mode = 'fund' | 'withdraw';

export default function WalletHome() {
  const router = useRouter();
  const qc = useQueryClient();
  const sc = useWalletScope();
  const scope0 = sc.scope;
  const overview = useQuery({ queryKey: ['wallet', 'overview', scope0?.key], queryFn: () => (scope0 as WalletScope).overview(), enabled: !!scope0 });
  const recent = useQuery({ queryKey: ['wallet', 'recent', scope0?.key], queryFn: () => (scope0 as WalletScope).transactions(0, {}, 5), enabled: !!scope0 });
  const [mode, setMode] = useState<Mode | null>(null);
  const [amountText, setAmountText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const attempt = useRef(new AttemptKey(newIdempotencyKey));
  const guard = useGuard();

  if (sc.loading || overview.isLoading) return <LoadingState label="Loading your demo wallet…" />;
  if (sc.failed || overview.isError || !overview.data || !scope0) {
    return <ErrorState message="Could not load this wallet. Nothing was changed." onRetry={() => { sc.retry(); overview.refetch(); }} />;
  }
  const w = overview.data;
  const scope: WalletScope = scope0;
  const can = (p: string) => scope.permissions.includes(p as never);
  const walletParams = sc.walletParam ? { wallet: sc.walletParam } : undefined;
  const max = mode === 'fund' ? w.limits.demoFundingPerRequestMax : w.limits.withdrawalMax;

  function begin(m: Mode) { setMode(m); setAmountText(''); setError(null); setReview(null); setNotice(null); }
  function toReview() {
    const p = parseAmountInput(amountText, max);
    if (!p.ok) { setError(p.error); return; }
    setError(null); setReview(p.value);
  }
  async function confirm() {
    if (!review || !mode) return;
    await guard.run(async () => {
      try {
        const sig = `${mode}|${review}|${w.currency}`;
        const tx: WalletTransaction = mode === 'fund'
          ? await scope.demoFunding(review, attempt.current.keyFor(sig))
          : await scope.requestWithdrawal(review, attempt.current.keyFor(sig));
        attempt.current.settle();
        setNotice(`${mode === 'fund' ? 'Demo funds added (simulated).' : 'Simulated withdrawal requested. No real money moves.'} Reference ${tx.reference}.`);
        setReview(null); setMode(null);
        await qc.invalidateQueries({ queryKey: ['wallet'] });
      } catch (e) {
        attempt.current.onError(e);
        setReview(null);
        setError(describeWalletError(walletErrorOf(e)));
      }
    });
  }

  const balance = Number(w.balance);
  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: sc.business ? sc.business.businessName : 'Demo wallet', headerStyle: { backgroundColor: colors.paper } }} />
      <SimulatedBanner />
      <Card>
        <Text style={styles.label}>{scope.kind === 'business' ? 'Business simulated balance' : 'Simulated balance'}</Text>
        {sc.business ? <Text style={styles.hint}>{roleDescription(sc.business.role)}</Text> : null}
        <Text style={styles.balance} accessibilityLabel={`Simulated balance ${formatMoney(balance, w.currency)}`}>{formatMoney(balance, w.currency)}</Text>
        <Text style={styles.hint}>Your wallet id (share it to receive demo funds):</Text>
        <Text selectable style={styles.walletId}>{w.walletId}</Text>
      </Card>

      <View style={styles.actions}>
        {can('SEND') ? <Button label="Send" onPress={() => router.push({ pathname: '/wallet/send', params: walletParams })} style={styles.action} /> : null}
        {can('REQUEST') ? <Button label="Request" variant="secondary" onPress={() => router.push({ pathname: '/wallet/request', params: walletParams })} style={styles.action} /> : null}
        {scope.kind === 'personal' ? <Button label="Pay a code" variant="secondary" onPress={() => router.push('/wallet/pay')} style={styles.action} /> : null}
      </View>
      <View style={styles.actions}>
        {can('FUND') ? <Button label="Add demo funds" variant="ghost" onPress={() => begin('fund')} style={styles.action} /> : null}
        {can('WITHDRAW') ? <Button label="Simulate withdrawal" variant="ghost" disabled={balance <= 0} onPress={() => begin('withdraw')} style={styles.action} /> : null}
      </View>
      <View style={styles.actions}>
        {scope.kind === 'personal' ? <Button label="Business wallets" variant="ghost" onPress={() => router.push('/wallet/business')} style={styles.action} /> : null}
        {can('MANAGE_MEMBERS') ? <Button label="People with access" variant="ghost" onPress={() => router.push({ pathname: '/wallet/members', params: walletParams })} style={styles.action} /> : null}
      </View>

      {notice ? <Text accessibilityRole="alert" style={styles.success}>{notice}</Text> : null}
      {mode && !review ? (
        <Card>
          <LabeledInput label={`${mode === 'fund' ? 'Demo funds to add' : 'Amount to withdraw (simulated)'} (${w.currency})`}
            keyboardType="decimal-pad" value={amountText} onChangeText={setAmountText} error={error}
            hint={mode === 'fund' ? `Up to ${formatMoney(Number(max), w.currency)} per request. These are not real funds.`
              : `Up to ${formatMoney(Number(max), w.currency)}. Only simulates a withdrawal: no bank account or cash is involved.`} />
          <View style={styles.actions}>
            <Button label="Review" onPress={toReview} style={styles.action} />
            <Button label="Cancel" variant="ghost" onPress={() => setMode(null)} style={styles.action} />
          </View>
        </Card>
      ) : null}
      {!mode && error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}

      <Text style={styles.section}>Recent activity</Text>
      <Card>
        {recent.isLoading ? <LoadingState /> : recent.isError ? <ErrorState message="Could not load activity." onRetry={() => recent.refetch()} />
          : recent.data && recent.data.items.length > 0 ? recent.data.items.map((t) => <TransactionRow key={t.reference} tx={t} />)
          : <Text style={styles.hint}>No simulated transactions yet. Add demo funds to get started.</Text>}
        <Button label="See all activity" variant="ghost" onPress={() => router.push({ pathname: '/wallet/activity', params: walletParams })} />
      </Card>

      <ConfirmDialog visible={!!review && !!mode} title={mode === 'fund' ? 'Add demo funds?' : 'Request a simulated withdrawal?'}
        message={`${review ? formatMoney(Number(review), w.currency) : ''}\n${mode === 'fund' ? 'Creates simulated demo value in your wallet. It is not a deposit.' : 'Demo funds are held until the simulated outcome. No real money, bank transfer or cash is involved.'}`}
        confirmLabel={mode === 'fund' ? 'Add demo funds' : 'Request withdrawal'} loading={guard.loading} onConfirm={confirm} onCancel={() => setReview(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  label: { fontSize: fontSize.sm, color: colors.muted },
  balance: { fontSize: fontSize['3xl'], fontWeight: '700', color: colors.ink, marginVertical: spacing[2] },
  hint: { fontSize: fontSize.xs, color: colors.muted },
  walletId: { fontSize: fontSize.md, fontWeight: '600', color: colors.ink, marginTop: spacing[1] },
  actions: { flexDirection: 'row', gap: spacing[2], marginVertical: spacing[2] },
  action: { flex: 1 },
  section: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginTop: spacing[5], marginBottom: spacing[2] },
  success: { color: colors.successStrong, marginVertical: spacing[2] },
  errorText: { color: colors.dangerStrong, marginVertical: spacing[2] },
});
