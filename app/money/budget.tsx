import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { formatMoney, MoneyDisplay } from '../../components/MoneyDisplay';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { moneyApi } from '../../services/moneyApi';
import type { IncomeType } from '../../types/enums';

const INCOME_TYPES: { value: IncomeType; label: string }[] = [
  { value: 'FIXED_INCOME', label: 'Fixed' },
  { value: 'VARIABLE_INCOME', label: 'Variable' },
  { value: 'IRREGULAR_INCOME', label: 'Irregular' },
];

export default function BudgetScreen() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({ queryKey: ['money-profile'], queryFn: moneyApi.getProfile });
  const incomeQuery = useQuery({ queryKey: ['money-income'], queryFn: moneyApi.listIncome });
  const summaryQuery = useQuery({ queryKey: ['money-income-summary'], queryFn: moneyApi.incomeSummary });
  const budgetQuery = useQuery({ queryKey: ['money-budget'], queryFn: moneyApi.getBudget, retry: false });

  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeSource, setIncomeSource] = useState('');
  const [budgetLabel, setBudgetLabel] = useState('Monthly budget');
  const [categories, setCategories] = useState<{ name: string; amount: string }[]>([
    { name: 'Essentials', amount: '' },
    { name: 'Savings', amount: '' },
  ]);
  const [error, setError] = useState<string | null>(null);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['money-income'] });
    queryClient.invalidateQueries({ queryKey: ['money-income-summary'] });
    queryClient.invalidateQueries({ queryKey: ['money-budget'] });
  }

  const updateIncomeType = useMutation({
    mutationFn: (incomeType: IncomeType) => moneyApi.updateProfile({ incomeType }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['money-profile'] }),
  });

  const addIncome = useMutation({
    mutationFn: () =>
      moneyApi.addIncome({
        amount: Number(incomeAmount),
        receivedDate: new Date().toISOString().slice(0, 10),
        source: incomeSource.trim() || null,
      }),
    onSuccess: () => {
      setIncomeAmount('');
      setIncomeSource('');
      setError(null);
      invalidate();
    },
    onError: (err) => setError(errMsg(err, 'Could not add income')),
  });

  const removeIncome = useMutation({
    mutationFn: (id: string) => moneyApi.deleteIncome(id),
    onSuccess: invalidate,
  });

  const saveBudget = useMutation({
    mutationFn: () =>
      moneyApi.saveBudget({
        label: budgetLabel.trim(),
        categories: categories
          .filter((c) => c.name.trim() && c.amount)
          .map((c) => ({ name: c.name.trim(), allocatedAmount: Number(c.amount) })),
      }),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err) => setError(errMsg(err, 'Could not save budget')),
  });

  const summary = summaryQuery.data;
  const budget = budgetQuery.data;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Income & Budget', headerStyle: { backgroundColor: colors.paper } }} />

      <Text style={styles.sectionTitle}>How does your income usually arrive?</Text>
      <View style={styles.chipRow}>
        {INCOME_TYPES.map((t) => (
          <Pressable accessibilityRole="button"
            key={t.value}
            onPress={() => updateIncomeType.mutate(t.value)}
            style={[styles.chip, profileQuery.data?.incomeType === t.value && styles.chipActive]}
          >
            <Text style={[styles.chipText, profileQuery.data?.incomeType === t.value && styles.chipTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Log income</Text>
      <Card style={styles.formCard}>
        <View style={styles.row}>
          <TextInput accessibilityLabel="Amount"
            style={[styles.input, styles.flex1]}
            value={incomeAmount}
            onChangeText={setIncomeAmount}
            placeholder="Amount"
            placeholderTextColor={colors.muted2}
            keyboardType="decimal-pad"
          />
          <TextInput accessibilityLabel="Source (optional)"
            style={[styles.input, styles.flex1]}
            value={incomeSource}
            onChangeText={setIncomeSource}
            placeholder="Source (optional)"
            placeholderTextColor={colors.muted2}
          />
        </View>
        <Button
          label="Add"
          onPress={() => addIncome.mutate()}
          disabled={!incomeAmount || addIncome.isPending}
          loading={addIncome.isPending}
          style={{ marginTop: spacing[3] }}
        />
      </Card>

      {summary && summary.buckets.some((b) => b.recordCount > 0) && (
        <Text style={styles.helperText}>
          Last 8 weeks — average{' '}
          {summary.averagePerBucket != null ? formatMoney(summary.averagePerBucket, summary.currency) : '—'} per week,
          lowest observed{' '}
          {summary.minimumObservedPerBucket != null ? formatMoney(summary.minimumObservedPerBucket, summary.currency) : '—'}.
          These are estimates based on what you've logged, not a guarantee.
        </Text>
      )}

      {(incomeQuery.data ?? []).slice(0, 8).map((r) => (
        <Card key={r.id} sunken style={styles.listRow}>
          <View style={styles.flex1}>
            <Text style={styles.listRowTitle}>{r.source || 'Income'}</Text>
            <Text style={styles.listRowMeta}>{r.receivedDate}</Text>
          </View>
          <MoneyDisplay amount={r.amount} currency={r.currency} size="sm" />
          <Pressable accessibilityRole="button" onPress={() => removeIncome.mutate(r.id)} style={styles.removeBtn}>
            <Text style={styles.removeBtnText}>✕</Text>
          </Pressable>
        </Card>
      ))}

      <Text style={styles.sectionTitle}>Budget</Text>
      {budget && (
        <Card style={styles.formCard}>
          <Text style={styles.listRowTitle}>{budget.label}</Text>
          {budget.categories.map((c) => (
            <View key={c.id} style={styles.row}>
              <Text style={[styles.listRowMeta, styles.flex1]}>{c.name}</Text>
              <MoneyDisplay amount={c.allocatedAmount} currency={budget.currency} size="sm" />
            </View>
          ))}
          <View style={styles.row}>
            <Text style={[styles.listRowTitle, styles.flex1]}>Total</Text>
            <MoneyDisplay amount={budget.totalAllocated} currency={budget.currency} size="sm" />
          </View>
        </Card>
      )}

      <Card style={styles.formCard}>
        <TextInput accessibilityLabel="Budget label"
          style={styles.input}
          value={budgetLabel}
          onChangeText={setBudgetLabel}
          placeholder="Budget label"
          placeholderTextColor={colors.muted2}
        />
        {categories.map((c, i) => (
          <View key={i} style={styles.row}>
            <TextInput accessibilityLabel="Category"
              style={[styles.input, styles.flex1]}
              value={c.name}
              onChangeText={(v) => setCategories((cur) => cur.map((cc, ci) => (ci === i ? { ...cc, name: v } : cc)))}
              placeholder="Category"
              placeholderTextColor={colors.muted2}
            />
            <TextInput accessibilityLabel="Amount"
              style={[styles.input, styles.flex1]}
              value={c.amount}
              onChangeText={(v) => setCategories((cur) => cur.map((cc, ci) => (ci === i ? { ...cc, amount: v } : cc)))}
              placeholder="Amount"
              placeholderTextColor={colors.muted2}
              keyboardType="decimal-pad"
            />
          </View>
        ))}
        <Button
          label="Add category"
          variant="ghost"
          onPress={() => setCategories((cur) => [...cur, { name: '', amount: '' }])}
          style={{ marginTop: spacing[2] }}
        />
        <Button
          label="Save budget"
          onPress={() => saveBudget.mutate()}
          loading={saveBudget.isPending}
          style={{ marginTop: spacing[2] }}
        />
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

function errMsg(err: unknown, fallback: string): string {
  if (err instanceof ApiError || err instanceof NetworkError) return err.message;
  return fallback;
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  flex1: { flex: 1 },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[2] },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    marginTop: spacing[4],
    marginBottom: spacing[2],
  },
  chipRow: { flexDirection: 'row', gap: spacing[2] },
  chip: {
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[4],
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.teal, borderColor: colors.teal },
  chipText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
  chipTextActive: { color: colors.white },
  formCard: { gap: spacing[2] },
  row: { flexDirection: 'row', gap: spacing[2], alignItems: 'center' },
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
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  listRowTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
  listRowMeta: { fontSize: fontSize.xs, color: colors.muted },
  removeBtn: { padding: spacing[1] },
  removeBtnText: { color: colors.dangerStrong, fontSize: fontSize.sm },
  helperText: { fontSize: fontSize.xs, color: colors.muted, marginTop: spacing[2] },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm, marginTop: spacing[3], textAlign: 'center' },
});
