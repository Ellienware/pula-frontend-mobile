import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'expo-router';
import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { ApiError } from '../lib/apiClient';
import { marketApi } from '../services/marketApi';
import { walletApi } from '../services/walletApi';
import { Button } from './Button';
import { formatMoney } from './MoneyDisplay';

/** The machine-readable code the backend puts on a failed wallet request, if any. */
function codeOf(e: unknown): string | undefined {
  return e instanceof ApiError ? (e.body as { code?: string } | null | undefined)?.code : undefined;
}

/**
 * Pays one order from the SIMULATED demo wallet. The amount is the server's stored total and tapping the button is the
 * buyer's explicit confirmation of exactly that amount. This never decides an order is paid: it shows what the backend
 * returns and reloads the order only when the backend says the payment succeeded.
 */
export function WalletPayPanel({ orderId, amount, currency }: { orderId: string; amount: number; currency: string }) {
  const qc = useQueryClient();
  const inFlight = useRef(false); // blocks a second tap before the pending state re-renders
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);
  const [pending, setPending] = useState(false);
  const wallet = useQuery({ queryKey: ['wallet-overview-for-checkout'], queryFn: () => walletApi.overview(), retry: false });

  const pay = useMutation({
    mutationFn: () => marketApi.payOrderWithWallet(orderId, amount),
    onMutate: () => { setError(null); setPending(false); },
    onSuccess: (r) => {
      if (r.paid) {
        qc.invalidateQueries({ queryKey: ['order', orderId] });
        qc.invalidateQueries({ queryKey: ['consumer-payment-session', orderId] });
        qc.invalidateQueries({ queryKey: ['wallet-overview-for-checkout'] });
      } else {
        setPending(true);
      }
    },
    onError: (e) => {
      setError({ code: codeOf(e), message: e instanceof Error ? e.message : 'Something went wrong. Check your connection and try again.' });
      qc.invalidateQueries({ queryKey: ['wallet-overview-for-checkout'] });
    },
    onSettled: () => { inFlight.current = false; },
  });

  const submit = () => {
    if (inFlight.current || pay.isPending) return;
    inFlight.current = true;
    pay.mutate();
  };

  const short = error?.code === 'INSUFFICIENT_FUNDS';
  return (
    <View style={styles.card}>
      <Text style={styles.strong}>Demo wallet payment — simulated. No real money moves, and no shop, restaurant or supplier is actually paid.</Text>
      <View style={styles.row}><Text style={styles.body}>Order total</Text><Text style={styles.body}>{formatMoney(amount, currency)}</Text></View>
      {wallet.data && (
        <View style={styles.row}>
          <Text style={styles.body}>Your demo wallet balance</Text>
          <Text style={styles.body}>{formatMoney(Number(wallet.data.balance), wallet.data.currency)}</Text>
        </View>
      )}
      <Button label={`Pay ${formatMoney(amount, currency)} from demo wallet`} onPress={submit} loading={pay.isPending} disabled={pay.isPending} fullWidth />
      <Link href="/wallet" style={styles.link}>Open demo wallet</Link>
      {short && <Text style={styles.err} accessibilityRole="alert">Not enough demo funds. Add demo funds in your wallet, then come back and pay. Your order is held for a short time.</Text>}
      {error && !short && <Text style={styles.err} accessibilityRole="alert">{error.message}</Text>}
      {pending && <Text style={styles.body} accessibilityRole="alert">Your payment is still being finalised. Nothing is lost; check again in a moment.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  body: { fontSize: fontSize.sm, color: colors.ink },
  strong: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  link: { color: colors.goldStrong, fontWeight: '700', textAlign: 'center', fontSize: fontSize.sm },
  err: { color: colors.dangerStrong, fontSize: fontSize.xs },
});
