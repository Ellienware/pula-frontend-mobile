import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from './Button';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { ApiError, NetworkError } from '../lib/apiClient';
import { circleApi } from '../services/circleApi';
import type { RecurringFrequency } from '../types/enums';

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError || err instanceof NetworkError) return err.message;
  return fallback;
}

interface SheetProps {
  visible: boolean;
  circleId: string;
  onClose: () => void;
}

function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{title}</Text>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ---- Add Member ----

export function AddMemberSheet({ visible, circleId, onClose }: SheetProps) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => circleApi.addMember(circleId, { email: email.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['circle-members', circleId] });
      queryClient.invalidateQueries({ queryKey: ['circle', circleId] });
      setEmail('');
      onClose();
    },
    onError: (err) => setError(errorMessage(err, 'Could not add this member.')),
  });

  return (
    <Sheet visible={visible} title="Add Member" onClose={onClose}>
      <Text style={styles.label}>Email address</Text>
      <TextInput accessibilityLabel="Member email address"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="member@example.com"
        placeholderTextColor={colors.muted2}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Button label="Cancel" onPress={onClose} variant="ghost" style={{ flex: 1 }} disabled={mutation.isPending} />
        <Button
          label="Add"
          onPress={() => mutation.mutate()}
          disabled={email.trim().length === 0 || mutation.isPending}
          loading={mutation.isPending}
          style={{ flex: 1 }}
        />
      </View>
    </Sheet>
  );
}

// ---- Create Goal ----

export function CreateGoalSheet({ visible, circleId, onClose }: SheetProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => circleApi.createGoal(circleId, { title: title.trim(), targetAmount: Number(targetAmount) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['circle-goals', circleId] });
      setTitle('');
      setTargetAmount('');
      onClose();
    },
    onError: (err) => setError(errorMessage(err, 'Could not create this goal.')),
  });

  const canSubmit = title.trim().length > 0 && Number(targetAmount) > 0 && !mutation.isPending;

  return (
    <Sheet visible={visible} title="New Goal" onClose={onClose}>
      <Text style={styles.label}>Title</Text>
      <TextInput accessibilityLabel="Goal title" style={styles.input} value={title} onChangeText={setTitle} placeholder="e.g. Flight tickets" placeholderTextColor={colors.muted2} />
      <Text style={styles.label}>Target amount</Text>
      <TextInput accessibilityLabel="Target amount" style={styles.input} value={targetAmount} onChangeText={setTargetAmount} placeholder="0.00" placeholderTextColor={colors.muted2} keyboardType="decimal-pad" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Button label="Cancel" onPress={onClose} variant="ghost" style={{ flex: 1 }} disabled={mutation.isPending} />
        <Button label="Create Goal" onPress={() => mutation.mutate()} disabled={!canSubmit} loading={mutation.isPending} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

// ---- Create Expense: see components/SplitBillSheet.tsx ----
export { SplitBillSheet as CreateExpenseSheet } from './SplitBillSheet';

// ---- Create Payment Request ----

export function CreatePaymentRequestSheet({ visible, circleId, onClose }: SheetProps) {
  const queryClient = useQueryClient();
  const [amountPerMember, setAmountPerMember] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => circleApi.createPaymentRequest(circleId, { amountPerMember: Number(amountPerMember), note: note.trim() || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['circle-requests', circleId] });
      setAmountPerMember('');
      setNote('');
      onClose();
    },
    onError: (err) => setError(errorMessage(err, 'Could not create this request.')),
  });

  const canSubmit = Number(amountPerMember) > 0 && !mutation.isPending;

  return (
    <Sheet visible={visible} title="Request Payment" onClose={onClose}>
      <Text style={styles.label}>Amount per member</Text>
      <TextInput accessibilityLabel="Amount per member" style={styles.input} value={amountPerMember} onChangeText={setAmountPerMember} placeholder="0.00" placeholderTextColor={colors.muted2} keyboardType="decimal-pad" />
      <Text style={styles.label}>Note (optional)</Text>
      <TextInput accessibilityLabel="What's this for?" style={styles.input} value={note} onChangeText={setNote} placeholder="What's this for?" placeholderTextColor={colors.muted2} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Button label="Cancel" onPress={onClose} variant="ghost" style={{ flex: 1 }} disabled={mutation.isPending} />
        <Button label="Send Request" onPress={() => mutation.mutate()} disabled={!canSubmit} loading={mutation.isPending} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

// ---- Create Recurring Plan ----

const FREQUENCIES: RecurringFrequency[] = ['WEEKLY', 'BIWEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'];

export function CreateRecurringSheet({ visible, circleId, onClose }: SheetProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [amountPerMember, setAmountPerMember] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('MONTHLY');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      circleApi.createRecurring(circleId, {
        title: title.trim(),
        amountPerMember: Number(amountPerMember),
        frequency,
        generateFirstPeriod: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['circle-recurring', circleId] });
      setTitle('');
      setAmountPerMember('');
      onClose();
    },
    onError: (err) => setError(errorMessage(err, 'Could not create this recurring plan.')),
  });

  const canSubmit = title.trim().length > 0 && Number(amountPerMember) > 0 && !mutation.isPending;

  return (
    <Sheet visible={visible} title="New Recurring Contribution" onClose={onClose}>
      <Text style={styles.label}>Title</Text>
      <TextInput accessibilityLabel="Contribution title" style={styles.input} value={title} onChangeText={setTitle} placeholder="e.g. Monthly stokvel dues" placeholderTextColor={colors.muted2} />
      <Text style={styles.label}>Amount per member</Text>
      <TextInput accessibilityLabel="Amount per member" style={styles.input} value={amountPerMember} onChangeText={setAmountPerMember} placeholder="0.00" placeholderTextColor={colors.muted2} keyboardType="decimal-pad" />
      <Text style={styles.label}>Frequency</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {FREQUENCIES.map((f) => (
          <Pressable accessibilityRole="button" key={f} onPress={() => setFrequency(f)} style={[styles.chip, frequency === f && styles.chipSelected]}>
            <Text style={[styles.chipText, frequency === f && styles.chipTextSelected]}>{f.charAt(0) + f.slice(1).toLowerCase()}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Button label="Cancel" onPress={onClose} variant="ghost" style={{ flex: 1 }} disabled={mutation.isPending} />
        <Button label="Create Plan" onPress={() => mutation.mutate()} disabled={!canSubmit} loading={mutation.isPending} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(27, 23, 18, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing[6],
    maxHeight: '85%',
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[4],
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
    marginTop: spacing[3],
    marginBottom: spacing[1],
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.paper,
    color: colors.ink,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    backgroundColor: colors.paper,
  },
  chipSelected: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
  },
  chipText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.ink,
  },
  chipTextSelected: {
    color: colors.ink,
  },
  memberToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[1],
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.line,
    marginRight: spacing[2],
  },
  checkboxSelected: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  memberToggleName: {
    fontSize: fontSize.sm,
    color: colors.ink,
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  actions: {
    flexDirection: 'row',
    gap: spacing[3],
    marginTop: spacing[6],
    marginBottom: spacing[2],
  },
});
