import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { LabeledInput } from '../../components/wallet/shared';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { FALLBACK_CURRENCY } from '../../lib/config';
import {
  APPROVAL_CHOICES, FREQUENCY_CHOICES, FUNDS_NOTICE, STOKVEL_TYPE_CHOICES, emptyStokvelDraft, friendlyMembershipError, toCreatePayload,
  validateStokvelDraft, type StokvelDraft, type StokvelErrors,
} from '../../lib/stokvelMembership';
import { useGuard } from '../../lib/useGuard';
import { configApi } from '../../services/assistantApi';
import { membershipErrorOf, stokvelMembershipApi } from '../../services/stokvelMembershipApi';

/** Create a stokvel through POST /api/stokvels (the generic circle endpoint refuses stokvels). New stokvels are PRIVATE. */
export default function CreateStokvel() {
  const router = useRouter();
  const qc = useQueryClient();
  const currencyQuery = useQuery({ queryKey: ['currency-config'], queryFn: configApi.currency });
  const currency = currencyQuery.data?.defaultCurrency ?? FALLBACK_CURRENCY;
  const [d, setD] = useState<StokvelDraft>(emptyStokvelDraft());
  const [errors, setErrors] = useState<StokvelErrors>({});
  const [error, setError] = useState<string | null>(null);
  const guard = useGuard();
  const set = <K extends keyof StokvelDraft>(k: K, v: StokvelDraft[K]) => { setD((x) => ({ ...x, [k]: v })); setErrors({}); setError(null); };

  async function submit() {
    const found = validateStokvelDraft(d);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    await guard.run(async () => {
      try {
        const created = await stokvelMembershipApi.create(toCreatePayload(d, currency));
        await qc.invalidateQueries({ queryKey: ['circles'] });
        router.replace(`/stokvel/${created.circleId}`);
      } catch (e) {
        setError(friendlyMembershipError(membershipErrorOf(e)));
      }
    });
  }

  return (
    <ScrollView style={s.flex} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Create a stokvel', headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={s.hint}>{FUNDS_NOTICE}</Text>
      <Card>
        <LabeledInput label="Stokvel name" value={d.name} maxLength={120} onChangeText={(v) => set('name', v)} error={errors.name} autoCapitalize="words" />
        <LabeledInput label="Private notes for members (optional)" value={d.description} multiline maxLength={1000}
          onChangeText={(v) => set('description', v)} error={errors.description} autoCapitalize="sentences" />
      </Card>
      <Card>
        <Text style={s.title}>What kind of stokvel is it?</Text>
        {STOKVEL_TYPE_CHOICES.map((t) => (
          <Pressable key={t.value} onPress={() => set('stokvelType', t.value)} accessibilityRole="radio" accessibilityState={{ checked: d.stokvelType === t.value }}
            accessibilityLabel={`${t.label}. ${t.hint}`} style={[s.choice, d.stokvelType === t.value && s.choiceOn]}>
            <Text style={s.choiceLabel}>{t.label}</Text><Text style={s.hint}>{t.hint}</Text>
          </Pressable>
        ))}
      </Card>
      <Card>
        <LabeledInput label={`Each member contributes (${currency})${d.stokvelType === 'ROTATIONAL' ? '' : ' (optional)'}`} keyboardType="decimal-pad"
          value={d.contributionAmount} onChangeText={(v) => set('contributionAmount', v)} error={errors.contributionAmount} />
        <Text style={s.label}>How often</Text>
        <View style={s.chips}>{FREQUENCY_CHOICES.map((f) => (
          <Button key={f.value} label={f.label} variant={d.frequency === f.value ? 'primary' : 'ghost'} onPress={() => set('frequency', f.value)} />
        ))}</View>
        <LabeledInput label="Start date (optional, YYYY-MM-DD)" value={d.startDate} onChangeText={(v) => set('startDate', v)} error={errors.startDate} placeholder="2026-11-01" />
        <LabeledInput label={`Shared target (${currency}, optional)`} keyboardType="decimal-pad" value={d.targetAmount}
          onChangeText={(v) => set('targetAmount', v)} error={errors.targetAmount} />
        {d.targetAmount.trim() ? <LabeledInput label="Target date (optional, YYYY-MM-DD)" value={d.targetDate} onChangeText={(v) => set('targetDate', v)} error={errors.targetDate} /> : null}
      </Card>
      <Card>
        <Text style={s.title}>Who approves spending requests?</Text>
        {APPROVAL_CHOICES.map((a) => (
          <Pressable key={a.value} onPress={() => set('approvalRule', a.value)} accessibilityRole="radio" accessibilityState={{ checked: d.approvalRule === a.value }}
            accessibilityLabel={`${a.label}. ${a.hint}`} style={[s.choice, d.approvalRule === a.value && s.choiceOn]}>
            <Text style={s.choiceLabel}>{a.label}</Text><Text style={s.hint}>{a.hint}</Text>
          </Pressable>
        ))}
        {d.approvalRule === 'THRESHOLD' ? <LabeledInput label="Approvals needed" keyboardType="number-pad" value={d.approvalThreshold}
          onChangeText={(v) => set('approvalThreshold', v)} error={errors.approvalThreshold} /> : null}
        <Pressable onPress={() => set('membersCanVote', !d.membersCanVote)} accessibilityRole="checkbox" accessibilityState={{ checked: d.membersCanVote }} style={s.choice}>
          <Text style={s.choiceLabel}>{d.membersCanVote ? '☑ ' : '☐ '}Ordinary members can vote</Text>
        </Pressable>
      </Card>
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Button label="Create stokvel" loading={guard.loading} onPress={submit} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[2] },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink, marginBottom: spacing[1] },
  hint: { fontSize: fontSize.xs, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[3] },
  choice: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, padding: spacing[3], marginTop: spacing[2], backgroundColor: colors.card },
  choiceOn: { borderColor: colors.ink, backgroundColor: colors.tealSoft },
  choiceLabel: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
});
