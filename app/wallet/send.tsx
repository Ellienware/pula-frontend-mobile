import { useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { LabeledInput, SimulatedBanner } from '../../components/wallet/shared';
import { colors, fontSize, spacing } from '../../constants/theme';
import { AttemptKey } from '../../lib/attemptKey';
import { useGuard } from '../../lib/useGuard';
import { describeWalletError, newIdempotencyKey, parseAmountInput } from '../../lib/walletLogic';
import { walletErrorOf, type WalletScope } from '../../services/walletApi';
import { useWalletScope } from '../../lib/useWalletScope';
import type { Recipient, WalletTransaction } from '../../types/wallet';
import { useQuery } from '@tanstack/react-query';

export default function SendScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const sc = useWalletScope();
  const scope0 = sc.scope;
  const overview = useQuery({ queryKey: ['wallet', 'overview', scope0?.key], queryFn: () => (scope0 as WalletScope).overview(), enabled: !!scope0 });
  const [identifier, setIdentifier] = useState('');
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [amountText, setAmountText] = useState('');
  const [amount, setAmount] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WalletTransaction | null>(null);
  const attempt = useRef(new AttemptKey(newIdempotencyKey));
  const lookup = useGuard();
  const send = useGuard();

  if (sc.loading || overview.isLoading) return <LoadingState />;
  if (sc.failed || overview.isError || !overview.data || !scope0) return <ErrorState message="Could not load this wallet." onRetry={() => { sc.retry(); overview.refetch(); }} />;
  if (!scope0.permissions.includes('SEND')) return <ErrorState message="Your role on this wallet does not allow sending." />;
  const w = overview.data;
  const scope: WalletScope = scope0;

  async function find() {
    setError(null); setRecipient(null);
    if (!identifier.trim()) { setError('Enter a wallet id, email or phone number'); return; }
    await lookup.run(async () => {
      try { setRecipient(await scope.lookupRecipient(identifier.trim())); } catch (e) { setError(describeWalletError(walletErrorOf(e))); }
    });
  }
  function review() {
    if (!recipient) { setError('Find the recipient first'); return; }
    const p = parseAmountInput(amountText, w.limits.transferMax);
    if (!p.ok) { setError(p.error); return; }
    setError(null); setAmount(p.value);
  }
  async function confirm() {
    if (!recipient || !amount) return;
    await send.run(async () => {
      try {
        const tx = await scope.transfer(recipient.recipientId, amount, attempt.current.keyFor(`${recipient.recipientId}|${amount}|${w.currency}`));
        attempt.current.settle();
        setResult(tx); setAmount(null);
        await qc.invalidateQueries({ queryKey: ['wallet'] });
      } catch (e) {
        attempt.current.onError(e);
        setAmount(null);
        setError(describeWalletError(walletErrorOf(e)));
      }
    });
  }

  if (result) {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
        <Stack.Screen options={{ headerShown: true, title: 'Transfer sent' }} />
        <SimulatedBanner compact />
        <Card>
          <Text accessibilityRole="alert" style={styles.success}>Simulated transfer posted</Text>
          <Text style={styles.body}>{formatMoney(Number(result.amount), result.currency)} sent to {result.counterparty} as demo funds. This is not a real-world payment.</Text>
          <Text style={styles.hint}>Reference {result.reference}</Text>
        </Card>
        <Button label="Done" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Send demo funds', headerStyle: { backgroundColor: colors.paper } }} />
      <SimulatedBanner compact />
      <Card>
        <LabeledInput label="Recipient (wallet id PW-/BW-, email or phone)" value={identifier} onChangeText={(t) => { setIdentifier(t); setRecipient(null); }}
          hint="Exact match only. We show the recipient's first name and initial so you can check it is the right person." />
        <Button label="Find recipient" variant="secondary" loading={lookup.loading} onPress={find} />
        {recipient ? <Text accessibilityRole="alert" style={styles.recipient}>Sending to {recipient.displayName} ({recipient.recipientId})</Text> : null}
      </Card>
      <Card>
        <LabeledInput label={`Amount (${w.currency})`} keyboardType="decimal-pad" value={amountText} onChangeText={setAmountText}
          hint={`Available demo balance ${formatMoney(Number(w.balance), w.currency)}. Limit per transfer ${formatMoney(Number(w.limits.transferMax), w.currency)}.`} />
        {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
        <Button label="Review transfer" disabled={!recipient} onPress={review} />
      </Card>
      <ConfirmDialog visible={!!amount && !!recipient} title="Confirm simulated transfer"
        message={`To: ${recipient?.displayName ?? ''} (${recipient?.recipientId ?? ''})\nAmount: ${amount ? formatMoney(Number(amount), w.currency) : ''}\n\nDemo funds move between two PULA Money wallets. Nothing real is paid or settled.`}
        confirmLabel="Send demo funds" loading={send.loading} onConfirm={confirm} onCancel={() => setAmount(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  success: { color: colors.successStrong, fontSize: fontSize.lg, fontWeight: '700', marginBottom: spacing[2] },
  body: { color: colors.ink, fontSize: fontSize.base },
  hint: { color: colors.muted, fontSize: fontSize.xs, marginTop: spacing[2] },
  recipient: { color: colors.ink, fontWeight: '600', marginTop: spacing[3] },
  errorText: { color: colors.dangerStrong, marginBottom: spacing[2] },
});
