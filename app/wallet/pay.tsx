import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatMoney } from '../../components/MoneyDisplay';
import { LabeledInput, SimulatedBanner, WalletQrScanModal } from '../../components/wallet/shared';
import { StatusPill, formatWhen } from '../../components/wallet/rows';
import { colors, fontSize, spacing } from '../../constants/theme';
import { useGuard } from '../../lib/useGuard';
import { describeWalletError, extractPaymentCode, requestStatusLabel, requestStatusTone, reviewView } from '../../lib/walletLogic';
import { walletApi, walletErrorOf } from '../../services/walletApi';
import type { PaymentRequest, PaymentResult } from '../../types/wallet';

/**
 * Scan or paste a code, REVIEW who/how much/what for, then explicitly confirm. Opening a code never moves funds; only the
 * confirm button does, and the server re-checks status and amount at that moment.
 */
export default function PayScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [result, setResult] = useState<PaymentResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const open = useGuard();
  const pay = useGuard();
  const reject = useGuard();
  const seen = useRef<string | null>(null);

  const resolve = useCallback(async (raw: string) => {
    setError(null); setResult(null); setRequest(null); setCode(null);
    const c = extractPaymentCode(raw);
    if (!c) { setError('That is not a PULA payment code. Scan or paste the code you were given.'); return; }
    await open.run(async () => {
      try { setRequest(await walletApi.resolveCode(c)); setCode(c); } catch (e) { setError(describeWalletError(walletErrorOf(e))); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (params.code && params.code !== seen.current) { seen.current = params.code; setText(params.code); resolve(params.code); }
  }, [params.code, resolve]);

  const onScanned = useCallback((c: string) => { setScanning(false); setText(c); resolve(c); }, [resolve]);

  async function confirm() {
    if (!request || !code) return;
    await pay.run(async () => {
      try {
        const r = await walletApi.payRequest(code, request.amount, request.currency);
        setResult(r); setRequest(r.request); setConfirming(false);
        await qc.invalidateQueries({ queryKey: ['wallet'] });
      } catch (e) {
        setConfirming(false);
        setError(describeWalletError(walletErrorOf(e)));
        try { setRequest(await walletApi.resolveCode(code)); } catch { /* keep the previous review */ }
      }
    });
  }
  async function decline() {
    if (!code) return;
    await reject.run(async () => {
      try { setRequest(await walletApi.rejectRequest(code)); } catch (e) { setError(describeWalletError(walletErrorOf(e))); }
    });
  }
  function reset() { setText(''); setCode(null); setRequest(null); setResult(null); setError(null); }

  const view = request ? reviewView(request, result !== null) : null;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Pay a request', headerStyle: { backgroundColor: colors.paper } }} />
      <SimulatedBanner compact />
      <Card>
        <LabeledInput label="Payment code" placeholder="PULAPAY1.…" value={text} onChangeText={setText} spellCheck={false}
          hint="Scanning or pasting a code only opens it so you can review it. Nothing is paid yet." />
        <View style={styles.actions}>
          <Button label="Open request" loading={open.loading} onPress={() => resolve(text)} style={styles.action} />
          <Button label="Scan QR" variant="secondary" onPress={() => setScanning(true)} style={styles.action} />
        </View>
        {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
      </Card>

      {request ? (
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>Review</Text>
            <StatusPill label={requestStatusLabel(request.status)} tone={requestStatusTone(request.status)} />
          </View>
          <Text style={styles.line}>Pay to: <Text style={styles.strong}>{request.requesterName}</Text></Text>
          <Text style={styles.line}>Amount: <Text style={styles.strong}>{formatMoney(Number(request.amount), request.currency)} (simulated)</Text></Text>
          <Text style={styles.line}>For: <Text style={styles.strong}>{request.purpose}</Text></Text>
          <Text style={styles.line}>Expires: {formatWhen(request.expiresAt)}</Text>
          {view?.message ? (
            <Text accessibilityRole={view.kind === 'paid-now' ? 'alert' : undefined} style={view.kind === 'paid-now' ? styles.success : styles.hint}>
              {view.message}
              {view.kind === 'paid-now' ? ` Reference ${result?.transaction?.reference ?? request.transactionReference}.` : ''}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {view?.showPay ? <Button label="Review & pay" onPress={() => setConfirming(true)} style={styles.action} /> : null}
            {view?.showReject ? <Button label="Decline" variant="ghost" loading={reject.loading} onPress={decline} style={styles.action} /> : null}
            {view?.showDone ? <Button label="Done" variant="ghost" onPress={reset} style={styles.action} /> : null}
          </View>
        </Card>
      ) : null}

      <WalletQrScanModal visible={scanning} onCode={onScanned} onClose={() => setScanning(false)} />
      <ConfirmDialog visible={confirming && !!request} title="Confirm simulated payment"
        message={request ? `To: ${request.requesterName}\nAmount: ${formatMoney(Number(request.amount), request.currency)}\nFor: ${request.purpose}\n\nDemo funds will move from your wallet to the requester's wallet. This is not a real-world payment.` : ''}
        confirmLabel="Pay with demo funds" loading={pay.loading} onConfirm={confirm} onCancel={() => setConfirming(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[2] },
  action: { flexGrow: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing[2] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  line: { fontSize: fontSize.base, color: colors.muted, marginTop: spacing[1] },
  strong: { color: colors.ink, fontWeight: '700' },
  hint: { color: colors.muted, fontSize: fontSize.sm, marginTop: spacing[2] },
  success: { color: colors.successStrong, marginTop: spacing[2] },
  errorText: { color: colors.dangerStrong, marginTop: spacing[2] },
});
