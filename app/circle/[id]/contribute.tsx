import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { PaymentConfirmation } from '../../../components/ConfirmDialog';
import { formatMoney } from '../../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { ApiError, NetworkError } from '../../../lib/apiClient';
import { circleApi } from '../../../services/circleApi';
import { DemoPaymentNotice } from '../../../components/DemoPaymentNotice';

type Step = 'amount' | 'confirm' | 'result';

export default function ContributeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const circleQuery = useQuery({ queryKey: ['circle', id], queryFn: () => circleApi.get(id) });

  const [step, setStep] = useState<Step>('amount');
  const [amount, setAmount] = useState('');
  const [resultError, setResultError] = useState<string | null>(null);
  const [resultUnknown, setResultUnknown] = useState(false);

  const mutation = useMutation({
    mutationFn: () => circleApi.contribute(id, { amount: Number(amount) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['circle', id] });
      queryClient.invalidateQueries({ queryKey: ['circles'] });
      queryClient.invalidateQueries({ queryKey: ['circle-activity', id] });
      setStep('result');
    },
    onError: (err) => {
      // A NetworkError means the request never confirmed reaching the server —
      // the payment's true state is unknown, not failed. Never claim success,
      // but never claim a hard failure either; tell the person to check
      // Activity before trying again to avoid an accidental double-contribution.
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

  if (circleQuery.isLoading) return <LoadingState label="Loading circle…" />;
  if (circleQuery.isError || !circleQuery.data) {
    return <ErrorState message="We couldn't load this circle." onRetry={circleQuery.refetch} error={circleQuery.error} />;
  }

  const circle = circleQuery.data;
  const amountNumber = Number(amount);
  const canContinue = amount.length > 0 && amountNumber > 0 && !Number.isNaN(amountNumber);

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Contribute', headerStyle: { backgroundColor: colors.paper } }} />
      <DemoPaymentNotice kind="contribution" style={{ marginHorizontal: spacing[5], marginTop: spacing[3], marginBottom: 0 }} />

      {step === 'amount' && (
        <View style={styles.container}>
          <Text style={styles.circleName}>{circle.name}</Text>
          <Text style={styles.label}>Amount ({circle.currency})</Text>
          <TextInput accessibilityLabel="Contribution amount"
            style={styles.amountInput}
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            placeholderTextColor={colors.muted2}
            keyboardType="decimal-pad"
            autoFocus
          />
          <Button label="Review" onPress={() => setStep('confirm')} disabled={!canContinue} fullWidth size="lg" style={{ marginTop: spacing[6] }} />
        </View>
      )}

      {/* The confirm step reuses PaymentConfirmation — no separate manual review
          screen, since that component already shows line items + amount and
          requires an explicit tap before anything is sent to the backend. */}
      <PaymentConfirmation
        visible={step === 'confirm'}
        actionTitle="Contribute"
        lines={[{ label: 'Circle', value: circle.name }]}
        amount={amountNumber || 0}
        currency={circle.currency}
        loading={mutation.isPending}
        onConfirm={() => mutation.mutate()}
        onCancel={() => setStep('amount')}
      />

      {step === 'result' && (
        <View style={styles.container}>
          {mutation.isSuccess ? (
            <Card style={styles.resultCard}>
              <Text style={styles.resultGlyphSuccess}>✓</Text>
              <Text style={styles.resultTitle}>Contribution successful</Text>
              <Text style={styles.resultDetail}>
                You contributed {formatMoney(amountNumber, circle.currency)} to {circle.name}.
              </Text>
              <Button label="Back to Circle" onPress={() => router.replace(`/circle/${id}`)} fullWidth size="lg" style={{ marginTop: spacing[6] }} />
            </Card>
          ) : (
            <Card style={styles.resultCard}>
              <Text style={styles.resultGlyphError}>{resultUnknown ? '?' : '✕'}</Text>
              <Text style={styles.resultTitle}>{resultUnknown ? "We couldn't confirm this contribution" : 'Contribution failed'}</Text>
              <Text style={styles.resultDetail}>
                {resultUnknown
                  ? 'Check the circle\'s Activity tab before trying again — it may have gone through even though we lost the response.'
                  : resultError}
              </Text>
              <Button
                label={resultUnknown ? 'Check Activity' : 'Try Again'}
                onPress={() => (resultUnknown ? router.replace(`/circle/${id}`) : setStep('amount'))}
                fullWidth
                size="lg"
                style={{ marginTop: spacing[6] }}
              />
            </Card>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5] },
  circleName: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[6],
    textAlign: 'center',
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.muted,
    textAlign: 'center',
  },
  amountInput: {
    fontSize: fontSize['3xl'],
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.line,
    paddingVertical: spacing[3],
    marginTop: spacing[2],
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
