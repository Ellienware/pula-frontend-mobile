import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ErrorState, LoadingState } from '../../components/States';
import { LabeledInput } from '../../components/wallet/shared';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import {
  CAPABILITY_CHOICES, FULFILMENT_CHOICES, REGISTRATION_CHOICES, REGISTRATION_DISCLAIMER, TYPE_CHOICES,
  emptyDraft, toPayload, toggle, validateAll, validateStep, withType,
  type BusinessDraft, type Errors,
} from '../../lib/businessSetup';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { useGuard } from '../../lib/useGuard';
import { marketApi } from '../../services/marketApi';
import type { CreateBusinessRequest } from '../../types/api';

const STEP_TITLES = ['Business type', 'Business details', "What you'll do and registration"];

/**
 * PULA Business setup (mobile): the same 3 steps and rules as the web CreateBusinessModal. The business is created through the
 * existing POST /api/businesses, which derives the owner from the signed-in user. Registration is self-declared only.
 */
export default function NewBusinessScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const existing = useQuery({ queryKey: ['my-business'], queryFn: marketApi.myBusiness, retry: false });
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [draft, setDraft] = useState<BusinessDraft>(emptyDraft());
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const guard = useGuard();

  const create = useMutation({
    mutationFn: () => marketApi.createBusiness(toPayload(draft) as CreateBusinessRequest),
  });

  if (existing.isLoading) return <LoadingState label="Checking your business…" />;
  const none = existing.isError && existing.error instanceof ApiError && existing.error.status === 404;
  if (existing.isError && !none) {
    return <ErrorState message="Could not check whether you already have a business." onRetry={() => existing.refetch()} />;
  }
  if (existing.data) {
    return (
      <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
        <Stack.Screen options={{ headerShown: true, title: 'Your business', headerStyle: { backgroundColor: colors.paper } }} />
        <Card>
          <Text style={styles.title}>You already have a business</Text>
          <Text style={styles.body}>{existing.data.name} is set up. Each PULA account can have one business profile.</Text>
          <Button label="Open Seller Hub" onPress={() => router.replace('/seller')} />
        </Card>
      </ScrollView>
    );
  }

  function patch(p: Partial<BusinessDraft>) { setDraft((d) => ({ ...d, ...p })); setErrors({}); setFormError(null); }

  function next() {
    const e = validateStep(step, draft);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep((s) => (Math.min(2, s + 1) as 0 | 1 | 2));
  }

  async function submit() {
    const bad = validateAll(draft);
    if (bad) { setStep(bad.step); setErrors(bad.errors); return; }
    setFormError(null);
    await guard.run(async () => {
      try {
        await create.mutateAsync();
        await Promise.all(['my-business', 'business-readiness', 'seller-dashboard', 'business-documents']
          .map((k) => qc.invalidateQueries({ queryKey: [k] })));
        router.replace('/seller');
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          await qc.invalidateQueries({ queryKey: ['my-business'] }); // someone (or an earlier tap) already created it
          setFormError('You already have a business profile.');
        } else if (err instanceof ApiError || err instanceof NetworkError) {
          setFormError(err.message);
        } else {
          setFormError('Could not create your business. Nothing was saved. Please try again.');
        }
      }
    });
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Set up your business', headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={styles.step} accessibilityRole="header">Step {step + 1} of 3 — {STEP_TITLES[step]}</Text>

      {step === 0 ? (
        <Card>
          <Text style={styles.title}>What kind of business are you?</Text>
          {errors.businessType ? <Text accessibilityRole="alert" style={styles.error}>{errors.businessType}</Text> : null}
          {TYPE_CHOICES.map((t) => {
            const on = draft.businessType === t.value;
            return (
              <Pressable key={t.value} onPress={() => setDraft((d) => withType(d, t.value))} accessibilityRole="radio"
                accessibilityState={{ checked: on }} accessibilityLabel={`${t.label}. ${t.hint}`} style={[styles.choice, on && styles.choiceOn]}>
                <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>{t.label}</Text>
                <Text style={styles.hint}>{t.hint}</Text>
              </Pressable>
            );
          })}
        </Card>
      ) : null}

      {step === 1 ? (
        <Card>
          <LabeledInput label="Business name" placeholder="Thandi's Spaza" value={draft.name} maxLength={80}
            onChangeText={(v) => patch({ name: v })} error={errors.name} autoCapitalize="words" />
          <LabeledInput label="Category" placeholder="Groceries" value={draft.category} maxLength={60}
            onChangeText={(v) => patch({ category: v })} error={errors.category} autoCapitalize="sentences" />
          <LabeledInput label="What do you sell or offer? (optional)" value={draft.description} multiline maxLength={500}
            onChangeText={(v) => patch({ description: v })} error={errors.description} autoCapitalize="sentences" />
          <LabeledInput label="Where do you trade? (optional)" placeholder="Soweto, Orlando East" value={draft.location} maxLength={120}
            onChangeText={(v) => patch({ location: v })} error={errors.location} autoCapitalize="words" />
          <LabeledInput label="Contact phone (optional)" placeholder="082 123 4567" value={draft.contactPhone} keyboardType="phone-pad"
            onChangeText={(v) => patch({ contactPhone: v })} error={errors.contactPhone} />
        </Card>
      ) : null}

      {step === 2 ? (
        <>
          <Card>
            <Text style={styles.title}>What will your business do on PULA?</Text>
            {errors.capabilities ? <Text accessibilityRole="alert" style={styles.error}>{errors.capabilities}</Text> : null}
            {CAPABILITY_CHOICES.map((c) => (
              <Check key={c.value} label={c.label} on={draft.capabilities.includes(c.value)}
                onPress={() => patch({ capabilities: toggle(draft.capabilities, c.value) })} />
            ))}
          </Card>
          {draft.capabilities.includes('CAN_SELL_TO_CONSUMERS') ? (
            <Card>
              <Text style={styles.title}>How do customers get their orders?</Text>
              {errors.fulfilmentOptions ? <Text accessibilityRole="alert" style={styles.error}>{errors.fulfilmentOptions}</Text> : null}
              {FULFILMENT_CHOICES.map((f) => (
                <Check key={f.value} label={f.label} on={draft.fulfilmentOptions.includes(f.value)}
                  onPress={() => patch({ fulfilmentOptions: toggle(draft.fulfilmentOptions, f.value) })} />
              ))}
            </Card>
          ) : null}
          <Card>
            <Text style={styles.title}>Registration</Text>
            <Text style={styles.hint}>{REGISTRATION_DISCLAIMER}</Text>
            {REGISTRATION_CHOICES.map((r) => {
              const on = draft.registrationStatus === r.value;
              return (
                <Pressable key={r.value} onPress={() => patch({ registrationStatus: r.value })} accessibilityRole="radio"
                  accessibilityState={{ checked: on }} accessibilityLabel={r.label} style={[styles.choice, on && styles.choiceOn]}>
                  <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>{r.label}</Text>
                </Pressable>
              );
            })}
            {draft.registrationStatus !== 'NOT_REGISTERED' ? (
              <LabeledInput label="Registration number (optional)" value={draft.registrationNumber} maxLength={30} autoCapitalize="characters"
                onChangeText={(v) => patch({ registrationNumber: v })} error={errors.registrationNumber}
                hint="Stored as you typed it. PULA does not check it against any register." />
            ) : null}
          </Card>
        </>
      ) : null}

      {formError ? <Text accessibilityRole="alert" style={styles.error}>{formError}</Text> : null}
      <View style={styles.nav}>
        {step > 0 ? <Button label="Back" variant="ghost" onPress={() => { setErrors({}); setStep((s) => (s - 1) as 0 | 1 | 2); }} style={styles.navBtn} /> : null}
        {step < 2
          ? <Button label="Next" onPress={next} style={styles.navBtn} />
          : <Button label="Create my PULA Business" loading={guard.loading || create.isPending} onPress={submit} style={styles.navBtn} />}
      </View>
    </ScrollView>
  );
}

function Check({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}
      style={[styles.choice, on && styles.choiceOn]}>
      <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>{on ? '☑ ' : '☐ '}{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  step: { fontSize: fontSize.sm, color: colors.muted },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[2] },
  body: { fontSize: fontSize.base, color: colors.ink, marginBottom: spacing[3] },
  hint: { fontSize: fontSize.xs, color: colors.muted, marginTop: 2 },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong, marginVertical: spacing[1] },
  choice: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, padding: spacing[3], marginTop: spacing[2], backgroundColor: colors.card },
  choiceOn: { borderColor: colors.ink, backgroundColor: colors.tealSoft },
  choiceLabel: { fontSize: fontSize.base, color: colors.ink, fontWeight: '600' },
  choiceLabelOn: { color: colors.ink },
  nav: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[2] },
  navBtn: { flex: 1 },
});
