import { useMutation } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { moneyApi } from '../../services/moneyApi';
import type { AffordabilityAssessmentResponse } from '../../types/api';
import type { AffordabilityResult } from '../../types/enums';

const RESULT_LABELS: Record<AffordabilityResult, string> = {
  AFFORDABLE: 'Affordable',
  CAUTION: 'Use caution',
  NOT_RECOMMENDED: 'Not recommended',
  INSUFFICIENT_INFORMATION: 'Not enough info yet',
};

const RESULT_COLORS: Record<AffordabilityResult, string> = {
  AFFORDABLE: colors.success,
  CAUTION: colors.warning,
  NOT_RECOMMENDED: colors.dangerStrong,
  INSUFFICIENT_INFORMATION: colors.teal,
};

export default function AffordScreen() {
  const [amount, setAmount] = useState('');
  const [context, setContext] = useState('');
  const [category, setCategory] = useState('');
  const [result, setResult] = useState<AffordabilityAssessmentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = useMutation({
    mutationFn: () =>
      moneyApi.checkAffordability({
        amount: Number(amount),
        context: context.trim() || null,
        category: category.trim() || null,
      }),
    onSuccess: (r) => {
      setResult(r);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not check this');
    },
  });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen
        options={{ headerShown: true, title: 'Can I Afford This?', headerStyle: { backgroundColor: colors.paper } }}
      />

      <Text style={styles.helperText}>
        Checked against your budget category (if it matches one) or your recent average income. This is an
        estimate, not financial advice.
      </Text>

      <Card style={styles.formCard}>
        <TextInput accessibilityLabel="Amount"
          style={styles.input}
          value={amount}
          onChangeText={setAmount}
          placeholder="Amount"
          placeholderTextColor={colors.muted2}
          keyboardType="decimal-pad"
        />
        <TextInput accessibilityLabel="What's it for? (optional)"
          style={styles.input}
          value={context}
          onChangeText={setContext}
          placeholder="What's it for? (optional)"
          placeholderTextColor={colors.muted2}
        />
        <TextInput accessibilityLabel="Budget category (optional)"
          style={styles.input}
          value={category}
          onChangeText={setCategory}
          placeholder="Budget category (optional)"
          placeholderTextColor={colors.muted2}
        />
        <Button
          label="Check"
          onPress={() => check.mutate()}
          disabled={!amount || check.isPending}
          loading={check.isPending}
          style={{ marginTop: spacing[2] }}
        />
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {result && (
        <Card style={{ borderLeftWidth: 4, borderLeftColor: RESULT_COLORS[result.result] }}>
          <Text style={[styles.resultTitle, { color: RESULT_COLORS[result.result] }]}>{RESULT_LABELS[result.result]}</Text>
          <Text style={styles.resultBody}>{result.reasoning}</Text>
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
  resultCard: { borderLeftWidth: 4 },
  resultTitle: { fontSize: fontSize.md, fontWeight: '700' },
  resultBody: { fontSize: fontSize.sm, color: colors.ink, marginTop: spacing[2] },
});
