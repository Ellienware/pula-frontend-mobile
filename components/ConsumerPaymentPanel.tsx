import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { marketApi } from '../services/marketApi';
import { WalletPayPanel } from './WalletPayPanel';

/**
 * Shown on a consumer order whose payment is collected through Paystack. The order is only marked paid
 * after PULA verifies it with the provider; this never marks anything paid. Renders nothing for orders
 * paid the original way (the session lookup fails with 404).
 */
export function ConsumerPaymentPanel({ orderId }: { orderId: string }) {
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['consumer-payment-session', orderId], queryFn: () => marketApi.consumerPaymentSession(orderId), retry: false });
  const done = () => { qc.invalidateQueries({ queryKey: ['order', orderId] }); qc.invalidateQueries({ queryKey: ['consumer-payment-session', orderId] }); };
  const fail = (e: unknown) => setMsg(e instanceof Error ? e.message : 'Something went wrong. Check your connection and try again.');
  const refresh = useMutation({ mutationFn: () => marketApi.refreshConsumerPayment(orderId), onSuccess: done, onError: fail });
  const sandbox = useMutation({ mutationFn: (ref: string) => marketApi.sandboxCompletePayment(ref), onSuccess: done, onError: fail });

  const s = q.data;
  if (!s) return null;
  // Wallet orders are paid by a verified ledger debit, not through hosted checkout.
  if (s.mode === 'WALLET_SIMULATED') return <WalletPayPanel orderId={orderId} amount={s.amount} currency={s.currency} />;
  return (
    <View style={styles.card}>
      {s.sandbox && <Text style={styles.strong}>Demo payment — no real money moves. No shop or supplier is actually paid.</Text>}
      <Text style={styles.body}>Waiting for the payment provider. Your order is only marked paid once PULA verifies it.</Text>
      {s.checkoutUrl && (
        <Pressable accessibilityRole="button" style={styles.btn} onPress={() => Linking.openURL(s.checkoutUrl as string)}><Text style={styles.btnText}>Open payment page</Text></Pressable>
      )}
      {s.sandbox && (
        <Pressable accessibilityRole="button" style={styles.btn} disabled={sandbox.isPending} onPress={() => sandbox.mutate(s.reference)}><Text style={styles.btnText}>Complete sandbox payment</Text></Pressable>
      )}
      <Pressable accessibilityRole="button" onPress={() => refresh.mutate()}><Text style={styles.link}>{refresh.isPending ? 'Checking…' : 'Check payment status'}</Text></Pressable>
      {msg && <Text style={styles.err}>{msg}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  body: { fontSize: fontSize.sm, color: colors.ink },
  strong: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  btn: { backgroundColor: colors.success, borderRadius: radius.md, padding: spacing[3], alignItems: 'center' },
  btnText: { color: colors.card, fontWeight: '700' },
  link: { color: colors.goldStrong, fontWeight: '700', textAlign: 'center', fontSize: fontSize.sm },
  err: { color: colors.dangerStrong, fontSize: fontSize.xs },
});
