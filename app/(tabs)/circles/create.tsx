import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../../components/Button';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { configApi } from '../../../services/assistantApi';
import { circleApi } from '../../../services/circleApi';
import type { CircleType } from '../../../types/enums';
import { ApiError, NetworkError } from '../../../lib/apiClient';

const TYPE_OPTIONS: { value: CircleType; label: string; description: string }[] = [
  { value: 'SAVINGS_GOAL', label: 'Savings Goal', description: 'Everyone contributes toward a shared target.' },
  { value: 'ROTATING', label: 'Rotating', description: 'Members take turns receiving the pot (susu/tontine).' },
  { value: 'EXPENSE_POOL', label: 'Expense Pool', description: 'A recurring shared expense, like rent.' },
];

export default function CreateCircleScreen() {
  const queryClient = useQueryClient();
  const currencyQuery = useQuery({ queryKey: ['currency-config'], queryFn: configApi.currency });

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<CircleType>('SAVINGS_GOAL');
  const [goalAmount, setGoalAmount] = useState('');
  const [currency, setCurrency] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveCurrency = currency ?? currencyQuery.data?.defaultCurrency ?? '';

  const mutation = useMutation({
    mutationFn: () =>
      circleApi.create({
        name: name.trim(),
        description: description.trim() || undefined,
        type,
        currency: effectiveCurrency,
        goalAmount: goalAmount ? Number(goalAmount) : undefined,
      }),
    onSuccess: (circle) => {
      queryClient.invalidateQueries({ queryKey: ['circles'] });
      router.replace(`/circle/${circle.id}`);
    },
    onError: (err) => {
      if (err instanceof ApiError || err instanceof NetworkError) setError(err.message);
      else setError('Something went wrong creating your circle.');
    },
  });

  const canSubmit = name.trim().length > 0 && effectiveCurrency.length > 0 && !mutation.isPending;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: true, title: 'Create Circle', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Circle name</Text>
        <TextInput accessibilityLabel="Circle name" style={styles.input} value={name} onChangeText={setName} placeholder="December Trip" placeholderTextColor={colors.muted2} />

        <Text style={styles.label}>Description (optional)</Text>
        <TextInput accessibilityLabel="What's this circle for?"
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="What's this circle for?"
          placeholderTextColor={colors.muted2}
          multiline
        />

        <Text style={styles.label}>Type</Text>
        <View style={{ gap: spacing[2] }}>
          {TYPE_OPTIONS.map((option) => (
            <Pressable accessibilityRole="button"
              key={option.value}
              onPress={() => setType(option.value)}
              style={[styles.typeOption, type === option.value && styles.typeOptionSelected]}
            >
              <Text style={[styles.typeOptionLabel, type === option.value && styles.typeOptionLabelSelected]}>{option.label}</Text>
              <Text style={styles.typeOptionDescription}>{option.description}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Currency</Text>
        <View style={{ flexDirection: 'row', gap: spacing[2] }}>
          {(currencyQuery.data?.supportedCurrencies ?? [effectiveCurrency]).filter(Boolean).map((c) => (
            <Pressable accessibilityRole="button"
              key={c}
              onPress={() => setCurrency(c)}
              style={[styles.currencyChip, effectiveCurrency === c && styles.currencyChipSelected]}
            >
              <Text style={[styles.currencyChipText, effectiveCurrency === c && styles.currencyChipTextSelected]}>{c}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Goal amount (optional)</Text>
        <TextInput accessibilityLabel="Goal amount (optional)"
          style={styles.input}
          value={goalAmount}
          onChangeText={setGoalAmount}
          placeholder="0.00"
          placeholderTextColor={colors.muted2}
          keyboardType="decimal-pad"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          label="Create Circle"
          onPress={() => mutation.mutate()}
          disabled={!canSubmit}
          loading={mutation.isPending}
          fullWidth
          size="lg"
          style={{ marginTop: spacing[6] }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
    marginTop: spacing[4],
    marginBottom: spacing[1],
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.card,
    color: colors.ink,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  typeOption: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: spacing[3],
    backgroundColor: colors.card,
  },
  typeOptionSelected: {
    borderColor: colors.gold,
    backgroundColor: colors.goldSoft,
  },
  typeOptionLabel: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
  },
  typeOptionLabelSelected: {
    color: colors.goldStrong,
  },
  typeOptionDescription: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  currencyChip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.full,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    backgroundColor: colors.card,
  },
  currencyChipSelected: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  currencyChipText: {
    fontWeight: '700',
    color: colors.ink,
  },
  currencyChipTextSelected: {
    color: colors.white,
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[4],
  },
});
