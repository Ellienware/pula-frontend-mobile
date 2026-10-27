import { useMutation } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { MoneyDisplay } from '../../components/MoneyDisplay';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { moneyApi } from '../../services/moneyApi';
import type { LoanCalculationResponse } from '../../types/api';

export default function CreditScreen() {
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('');
  const [term, setTerm] = useState('12');
  const [fees, setFees] = useState('');
  const [result, setResult] = useState<LoanCalculationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const calculate = useMutation({
    mutationFn: () =>
      moneyApi.calculateLoan({
        principal: Number(principal),
        annualInterestRatePercent: Number(rate),
        termMonths: Number(term),
        fees: fees ? Number(fees) : null,
      }),
    onSuccess: (r) => {
      setResult(r);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not calculate this');
    },
  });

  const canCalculate = principal.length > 0 && rate.length > 0 && term.length > 0;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen
        options={{ headerShown: true, title: 'Loan Cost Calculator', headerStyle: { backgroundColor: colors.paper } }}
      />

      <Text style={styles.helperText}>
        An educational calculator — PULA doesn't lend money or arrange credit. This just shows the real cost
        of a loan with the terms you enter, so you can decide for yourself.
      </Text>

      <Card style={styles.formCard}>
        <TextInput accessibilityLabel="Loan amount"
          style={styles.input}
          value={principal}
          onChangeText={setPrincipal}
          placeholder="Loan amount"
          placeholderTextColor={colors.muted2}
          keyboardType="decimal-pad"
        />
        <TextInput accessibilityLabel="Interest rate (% per year)"
          style={styles.input}
          value={rate}
          onChangeText={setRate}
          placeholder="Interest rate (% per year)"
          placeholderTextColor={colors.muted2}
          keyboardType="decimal-pad"
        />
        <TextInput accessibilityLabel="Term (months)"
          style={styles.input}
          value={term}
          onChangeText={setTerm}
          placeholder="Term (months)"
          placeholderTextColor={colors.muted2}
          keyboardType="number-pad"
        />
        <TextInput accessibilityLabel="Fees (optional)"
          style={styles.input}
          value={fees}
          onChangeText={setFees}
          placeholder="Fees (optional)"
          placeholderTextColor={colors.muted2}
          keyboardType="decimal-pad"
        />
        <Button
          label="Calculate"
          onPress={() => calculate.mutate()}
          disabled={!canCalculate || calculate.isPending}
          loading={calculate.isPending}
          style={{ marginTop: spacing[2] }}
        />
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {result && (
        <Card style={styles.formCard}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Monthly repayment</Text>
            <MoneyDisplay amount={result.monthlyPayment} currency={result.currency} size="sm" />
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Total interest</Text>
            <MoneyDisplay amount={result.totalInterest} currency={result.currency} size="sm" />
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Total repayment (incl. fees)</Text>
            <MoneyDisplay amount={result.totalRepayment} currency={result.currency} size="sm" />
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Cost above what you borrowed</Text>
            <Text style={styles.rowValue}>{result.totalCostPercent}%</Text>
          </View>

          {result.warnings.length > 0 && (
            <View style={styles.warningBox}>
              {result.warnings.map((w, i) => (
                <Text key={i} style={styles.warningText}>
                  {w}
                </Text>
              ))}
            </View>
          )}

          <Text style={styles.disclaimer}>{result.disclaimer}</Text>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  helperText: { fontSize: fontSize.sm, color: colors.muted },
  formCard: { gap: spacing[3] },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    fontSize: fontSize.sm,
    color: colors.ink,
  },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm, textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { fontSize: fontSize.sm, color: colors.muted, flex: 1 },
  rowValue: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  warningBox: {
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing[3],
    gap: spacing[1],
  },
  warningText: { fontSize: fontSize.xs, color: colors.ink },
  disclaimer: { fontSize: fontSize.xs, color: colors.muted, fontStyle: 'italic' },
});
