import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { buildCreateRequest, DEADLINE_CHOICES, emptyBulkForm, validateBulkForm, type BulkCreateForm, type ShortfallPolicy } from '../../lib/bulkCreateLogic';
import { bulkApi } from '../../services/bulkApi';
import { marketApi } from '../../services/marketApi';

const POLICIES: { value: ShortfallPolicy; label: string }[] = [
  { value: 'CANCEL', label: 'Cancel the group (nothing is charged)' },
  { value: 'EXTEND', label: 'Extend the deadline (up to 3 times), then cancel' },
  { value: 'ASK_PARTICIPANTS', label: 'Ask each business to approve the new price if the minimum is met' },
];

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/** Start a collective purchase. The server enforces the supplier minimum, prices and who may create; no price is sent from here. */
export default function CreateBulkScreen() {
  const qc = useQueryClient();
  const [form, setForm] = useState<BulkCreateForm>(emptyBulkForm());
  const [submitted, setSubmitted] = useState(false);
  const products = useQuery({ queryKey: ['wholesale-products-for-bulk'], queryFn: () => marketApi.wholesaleProducts({ size: 50 }) });
  const product = useMemo(() => products.data?.content.find((p) => p.id === form.productId), [products.data, form.productId]);
  const errors = validateBulkForm(form, product?.moq);
  const set = <K extends keyof BulkCreateForm>(k: K, v: BulkCreateForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const create = useMutation({
    mutationFn: () => bulkApi.create(buildCreateRequest(form, new Date())),
    onSuccess: (d) => {
      void qc.invalidateQueries({ queryKey: ['bulk-mine'] });
      router.replace(`/bulk/${d.group.id}`);
    },
  });

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length === 0) create.mutate();
  };
  const err = (k: keyof typeof errors) => (submitted && errors[k] ? <Text style={styles.error} accessibilityRole="alert">{errors[k]}</Text> : null);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: true, title: 'Start a bulk purchase', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.muted}>Businesses buy together to reach the supplier's minimum or a volume price. You stay separate businesses: each pays only for its own share.</Text>

        <Text style={styles.label}>Product</Text>
        {products.isLoading ? <LoadingState /> : null}
        {products.isError ? <ErrorState message="We couldn't load wholesale products." onRetry={() => void products.refetch()} /> : null}
        {products.data?.content.map((p) => {
          const on = form.productId === p.id;
          return (
            <Pressable key={p.id} onPress={() => set('productId', p.id)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.option, on && styles.optionOn]}>
              <Text style={styles.optionTitle}>{on ? '● ' : '○ '}{p.name}</Text>
              <Text style={styles.muted}>{p.supplierBusinessName} · {formatMoney(p.pricePerPack, p.currency)}/pack · minimum {p.moq}</Text>
            </Pressable>
          );
        })}
        {err('productId')}
        {product ? <Text style={styles.muted}>Supplier minimum order: {product.moq} pack(s) of {product.packSize}. Prices are whatever the supplier configured; none are invented.</Text> : null}

        <Text style={styles.label}>Group name</Text>
        <TextInput style={styles.input} value={form.name} onChangeText={(v) => set('name', v)} maxLength={200} accessibilityLabel="Group name" />
        {err('name')}

        <Text style={styles.label}>Description (optional)</Text>
        <TextInput style={[styles.input, { minHeight: 72 }]} value={form.description} onChangeText={(v) => set('description', v)} multiline maxLength={2000} accessibilityLabel="Description" />

        <Text style={styles.label}>Target (packs)</Text>
        <TextInput style={styles.input} value={form.targetPacks} onChangeText={(v) => set('targetPacks', v)} keyboardType="number-pad" accessibilityLabel="Target packs" />
        {err('targetPacks')}

        <Text style={styles.label}>Order deadline</Text>
        <View style={styles.rowWrap}>
          {DEADLINE_CHOICES.map((d) => (
            <Pressable key={d} onPress={() => set('deadlineDays', d)} accessibilityRole="button" accessibilityState={{ selected: form.deadlineDays === d }} style={[styles.chip, form.deadlineDays === d && styles.chipOn]}>
              <Text style={[styles.chipText, form.deadlineDays === d && styles.chipTextOn]}>In {d} days</Text>
            </Pressable>
          ))}
        </View>
        {err('deadlineDays')}

        <Text style={styles.label}>If the target is not reached by the deadline</Text>
        {POLICIES.map((p) => {
          const on = form.shortfallPolicy === p.value;
          return (
            <Pressable key={p.value} onPress={() => set('shortfallPolicy', p.value)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.option, on && styles.optionOn]}>
              <Text style={styles.optionTitle}>{on ? '● ' : '○ '}{p.label}</Text>
            </Pressable>
          );
        })}

        <Text style={styles.label}>Collection and delivery options</Text>
        {([['allowSelfCollection', 'Self-collection'], ['allowSupplierDelivery', 'Supplier delivery (each business gives its own address)'], ['allowPulaRide', 'PULA Ride delivery']] as const).map(([k, label]) => (
          <View key={k} style={styles.switchRow}>
            <Text style={[styles.optionTitle, { flex: 1 }]}>{label}</Text>
            <Switch value={form[k]} onValueChange={(v) => set(k, v)} accessibilityLabel={label} />
          </View>
        ))}
        {err('fulfilment')}

        <Text style={styles.label}>Collection note (optional)</Text>
        <TextInput style={styles.input} value={form.collectionNote} onChangeText={(v) => set('collectionNote', v)} maxLength={500} accessibilityLabel="Collection note" />

        {create.isError ? <Text style={styles.error} accessibilityRole="alert">{msg(create.error)}</Text> : null}
        <Button label="Create draft" size="lg" fullWidth loading={create.isPending} onPress={submit} />
        <Text style={styles.muted}>This creates a draft only. Nothing is charged, and no money moves.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing[5], gap: spacing[2], paddingBottom: spacing[16] },
  muted: { fontSize: fontSize.sm, color: '#6b6b69' },
  label: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink, marginTop: spacing[3] },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, padding: spacing[3], fontSize: fontSize.md, color: colors.ink, backgroundColor: colors.card },
  option: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3], backgroundColor: colors.card },
  optionOn: { borderColor: '#1f7a1e', backgroundColor: colors.goldSoft },
  optionTitle: { fontSize: fontSize.sm, color: colors.ink, fontWeight: '600' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: spacing[2], backgroundColor: colors.card },
  chipOn: { borderColor: '#1f7a1e', backgroundColor: colors.goldSoft },
  chipText: { fontSize: fontSize.sm, color: colors.ink },
  chipTextOn: { fontWeight: '700', color: '#1f7a1e' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[1] },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
});
