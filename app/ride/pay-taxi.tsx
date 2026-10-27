import { useMutation, useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { PaymentConfirmation } from '../../components/ConfirmDialog';
import { QrScanModal } from '../../components/QrScanModal';
import { formatMoney } from '../../components/MoneyDisplay';
import { LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { AttemptKey, newAttemptId } from '../../lib/attemptKey';
import { FALLBACK_CURRENCY } from '../../lib/config';
import { configApi } from '../../services/assistantApi';
import { rideApi } from '../../services/rideApi';
import type { TaxiResponse } from '../../types/api';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';

type Step = 'code' | 'amount' | 'confirm' | 'result';

// One idempotency key per logical payment attempt: kept while the outcome is unknown (so a retry after a lost response
// cannot charge twice), rotated once the server has answered. Module-level so it survives leaving this screen.
const payKey = new AttemptKey(newAttemptId);

export default function PayTaxiScreen() {
  const currencyQuery = useQuery({ queryKey: ['currency-config'], queryFn: configApi.currency });

  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [resultError, setResultError] = useState<string | null>(null);
  const [resultUnknown, setResultUnknown] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [taxi, setTaxi] = useState<TaxiResponse | null>(null);

  const lookup = useMutation({
    mutationFn: () => rideApi.lookupTaxiByCode(code.trim()),
    onSuccess: (taxiResult) => {
      setLookupError(null);
      setTaxi(taxiResult);
      // Payments are always made by paymentCode (see PayTaxiRequest) — keep
      // `code` in sync with the canonical value the backend returned.
      setCode(taxiResult.paymentCode);
      setStep('amount');
    },
    onError: (err) => {
      if (err instanceof ApiError || err instanceof NetworkError) setLookupError(err.message);
      else setLookupError("Couldn't find a taxi with that code.");
    },
  });

  const lookupByQr = useMutation({
    mutationFn: (token: string) => rideApi.lookupTaxiByQr(token),
    onSuccess: (taxiResult) => {
      setLookupError(null);
      setTaxi(taxiResult);
      setCode(taxiResult.paymentCode);
      setScanning(false);
      setStep('amount');
    },
    onError: (err) => {
      setScanning(false);
      setLookupError(err instanceof ApiError || err instanceof NetworkError ? err.message : "Couldn't read that QR code.");
    },
  });

  const pay = useMutation({
    mutationFn: () => {
      const paymentCode = code.trim();
      const payCurrency = currencyQuery.data?.defaultCurrency ?? FALLBACK_CURRENCY;
      return rideApi.payTaxi({
        paymentCode,
        amount: Number(amount),
        currency: payCurrency,
        idempotencyKey: payKey.keyFor(`${paymentCode}|${Number(amount)}|${payCurrency}`),
      });
    },
    onSuccess: () => {
      payKey.settle();
      setStep('result');
    },
    onError: (err) => {
      payKey.onError(err);
      if (err instanceof NetworkError) {
        setResultUnknown(true);
        setResultError(err.message);
      } else if (err instanceof ApiError) {
        setResultUnknown(false);
        setResultError(err.message);
      } else {
        setResultUnknown(false);
        setResultError('Something went wrong. Please try again.');
      }
      setStep('result');
    },
  });

  const currency = currencyQuery.data?.defaultCurrency ?? FALLBACK_CURRENCY;
  const amountNumber = Number(amount);

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Pay Taxi', headerStyle: { backgroundColor: colors.paper } }} />
      <DemoPaymentNotice kind="taxi" style={{ marginHorizontal: spacing[5], marginTop: spacing[3], marginBottom: 0 }} />

      {step === 'code' && (
        <View style={styles.container}>
          <Text style={styles.instruction}>Enter the taxi's payment code</Text>
          <TextInput accessibilityLabel="Taxi payment code"
            style={styles.codeInput}
            value={code}
            onChangeText={setCode}
            placeholder="e.g. 48291"
            placeholderTextColor={colors.muted2}
            keyboardType="number-pad"
            autoFocus
          />
          {lookupError ? <Text style={styles.error}>{lookupError}</Text> : null}
          <Button
            label="Find Taxi"
            onPress={() => lookup.mutate()}
            disabled={code.trim().length === 0 || lookup.isPending}
            loading={lookup.isPending}
            fullWidth
            size="lg"
            style={{ marginTop: spacing[6] }}
          />
          <Button
            label="Scan QR Code Instead"
            onPress={() => setScanning(true)}
            variant="ghost"
            fullWidth
            style={{ marginTop: spacing[3] }}
          />
        </View>
      )}

      {step === 'amount' && taxi && (
        <View style={styles.container}>
          <Card style={{ marginBottom: spacing[5] }}>
            <Text style={styles.taxiLabel}>Taxi</Text>
            <Text style={styles.taxiId}>{taxi.publicTaxiId}</Text>
            <Text style={styles.taxiDriver}>{taxi.driverName}</Text>
            {taxi.makeModel ? <Text style={styles.taxiMeta}>{taxi.makeModel}</Text> : null}
          </Card>

          <Text style={styles.instruction}>Amount ({currency})</Text>
          <TextInput accessibilityLabel="Amount to pay"
            style={styles.amountInput}
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            placeholderTextColor={colors.muted2}
            keyboardType="decimal-pad"
            autoFocus
          />

          <Button
            label="Review"
            onPress={() => setStep('confirm')}
            disabled={!amount || amountNumber <= 0 || Number.isNaN(amountNumber)}
            fullWidth
            size="lg"
            style={{ marginTop: spacing[6] }}
          />
        </View>
      )}

      <PaymentConfirmation
        visible={step === 'confirm'}
        actionTitle="Pay Taxi"
        lines={
          taxi
            ? [
                { label: 'Taxi', value: taxi.publicTaxiId },
                { label: 'Driver', value: taxi.driverName },
              ]
            : []
        }
        amount={amountNumber || 0}
        currency={currency}
        loading={pay.isPending}
        onConfirm={() => pay.mutate()}
        onCancel={() => setStep('amount')}
      />

      {step === 'result' && (
        <View style={styles.container}>
          {pay.isSuccess ? (
            <Card style={styles.resultCard}>
              <Text style={styles.resultGlyphSuccess}>✓</Text>
              <Text style={styles.resultTitle}>Payment successful</Text>
              <Text style={styles.resultDetail}>
                Paid {formatMoney(amountNumber, currency)} to {taxi?.driverName ?? 'the driver'}.
              </Text>
              <Button label="Done" onPress={() => router.replace('/(tabs)/ride')} fullWidth size="lg" style={{ marginTop: spacing[6] }} />
            </Card>
          ) : (
            <Card style={styles.resultCard}>
              <Text style={styles.resultGlyphError}>{resultUnknown ? '?' : '✕'}</Text>
              <Text style={styles.resultTitle}>{resultUnknown ? "We couldn't confirm this payment" : 'Payment failed'}</Text>
              <Text style={styles.resultDetail}>
                {resultUnknown
                  ? "Don't pay again yet — check your recent payments before retrying, since this may have already gone through."
                  : resultError}
              </Text>
              <Button
                label={resultUnknown ? 'Back to Ride' : 'Try Again'}
                onPress={() => (resultUnknown ? router.replace('/(tabs)/ride') : setStep('amount'))}
                fullWidth
                size="lg"
                style={{ marginTop: spacing[6] }}
              />
            </Card>
          )}
        </View>
      )}

      <QrScanModal visible={scanning} onScanned={(token) => lookupByQr.mutate(token)} onClose={() => setScanning(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5] },
  instruction: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.muted,
    textAlign: 'center',
    marginBottom: spacing[2],
  },
  codeInput: {
    fontSize: fontSize['2xl'],
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    paddingVertical: spacing[4],
    letterSpacing: 4,
  },
  amountInput: {
    fontSize: fontSize['3xl'],
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.line,
    paddingVertical: spacing[3],
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
    textAlign: 'center',
  },
  taxiLabel: {
    fontSize: fontSize.xs,
    color: colors.muted,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  taxiId: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 2,
  },
  taxiDriver: {
    fontSize: fontSize.base,
    color: colors.ink,
    marginTop: spacing[1],
  },
  taxiMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  resultCard: {
    alignItems: 'center',
    paddingVertical: spacing[8],
  },
  resultGlyphSuccess: {
    fontSize: 48,
    color: colors.success,
    marginBottom: spacing[3],
  },
  resultGlyphError: {
    fontSize: 48,
    color: colors.dangerStrong,
    marginBottom: spacing[3],
  },
  resultTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'center',
  },
  resultDetail: {
    fontSize: fontSize.sm,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing[2],
  },
});
