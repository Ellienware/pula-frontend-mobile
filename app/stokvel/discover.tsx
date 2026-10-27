import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../../components/States';
import { StatusPill, formatWhen } from '../../components/wallet/rows';
import { LabeledInput } from '../../components/wallet/shared';
import { colors, fontSize, spacing } from '../../constants/theme';
import {
  FREQUENCY_CHOICES, FUNDS_NOTICE, STOKVEL_TYPE_CHOICES, contributionSummary, discoveryAction, friendlyMembershipError, requestStatusLabel,
  requestStatusTone, type DiscoverableStokvel, type DiscoverFilter,
} from '../../lib/stokvelMembership';
import { useGuard } from '../../lib/useGuard';
import { membershipErrorOf, stokvelMembershipApi } from '../../services/stokvelMembershipApi';

/** Discover stokvels whose organisers made them public. Only the public card is shown; asking to join sends a request for approval. */
export default function DiscoverStokvels() {
  const router = useRouter();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<DiscoverFilter>({});
  const [applied, setApplied] = useState<DiscoverFilter>({});
  const [page, setPage] = useState(0);
  const [asking, setAsking] = useState<DiscoverableStokvel | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const guard = useGuard();
  const list = useQuery({ queryKey: ['stokvel-discover', applied, page], queryFn: () => stokvelMembershipApi.discover(applied, page) });
  const mine = useQuery({ queryKey: ['stokvel-my-requests'], queryFn: stokvelMembershipApi.mine });
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['stokvel-discover'] }), qc.invalidateQueries({ queryKey: ['stokvel-my-requests'] })]);

  async function send() {
    if (!asking) return;
    await guard.run(async () => {
      try { await stokvelMembershipApi.requestToJoin(asking.circleId, message); setAsking(null); setMessage(''); setError(null); await refresh(); }
      catch (e) { setAsking(null); setError(friendlyMembershipError(membershipErrorOf(e))); }
    });
  }
  async function withdraw(circleId: string, requestId: string) {
    await guard.run(async () => {
      try { await stokvelMembershipApi.cancel(circleId, requestId); await refresh(); }
      catch (e) { setError(friendlyMembershipError(membershipErrorOf(e))); }
    });
  }

  return (
    <ScrollView style={s.flex} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Discover stokvels', headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={s.hint}>{FUNDS_NOTICE}</Text>
      <Card>
        <LabeledInput label="Search" value={filter.q ?? ''} onChangeText={(v) => setFilter({ ...filter, q: v })} placeholder="Name, summary or area" />
        <Text style={s.label}>Type</Text>
        <View style={s.chips}>
          <Button label="Any" variant={!filter.type ? 'primary' : 'ghost'} onPress={() => setFilter({ ...filter, type: '' })} />
          {STOKVEL_TYPE_CHOICES.map((t) => <Button key={t.value} label={t.label} variant={filter.type === t.value ? 'primary' : 'ghost'} onPress={() => setFilter({ ...filter, type: t.value })} />)}
        </View>
        <Text style={s.label}>How often</Text>
        <View style={s.chips}>
          <Button label="Any" variant={!filter.frequency ? 'primary' : 'ghost'} onPress={() => setFilter({ ...filter, frequency: '' })} />
          {FREQUENCY_CHOICES.map((f) => <Button key={f.value} label={f.label} variant={filter.frequency === f.value ? 'primary' : 'ghost'} onPress={() => setFilter({ ...filter, frequency: f.value })} />)}
        </View>
        <LabeledInput label="Area" value={filter.area ?? ''} onChangeText={(v) => setFilter({ ...filter, area: v })} />
        <LabeledInput label="Contribution from" keyboardType="decimal-pad" value={filter.minContribution ?? ''} onChangeText={(v) => setFilter({ ...filter, minContribution: v })} />
        <LabeledInput label="Contribution up to" keyboardType="decimal-pad" value={filter.maxContribution ?? ''} onChangeText={(v) => setFilter({ ...filter, maxContribution: v })} />
        <View style={s.chips}>
          <Button label="Search" onPress={() => { setPage(0); setApplied({ ...filter }); }} />
          <Button label="Clear" variant="ghost" onPress={() => { setFilter({}); setPage(0); setApplied({}); }} />
        </View>
      </Card>
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      {list.isLoading ? <LoadingState /> : list.isError || !list.data ? <ErrorState message="Could not load stokvels." onRetry={() => list.refetch()} />
        : list.data.items.length === 0 ? <Card><Text style={s.hint}>No stokvels match. Only stokvels whose organisers chose to be discoverable appear here. Try fewer filters, or ask an organiser for an invite code.</Text></Card>
        : list.data.items.map((c) => {
          const action = discoveryAction(c);
          return (
            <Card key={c.circleId}>
              <Text style={s.title}>{c.name}</Text>
              <Text style={s.hint}>{STOKVEL_TYPE_CHOICES.find((t) => t.value === c.stokvelType)?.label} · {contributionSummary(c.contributionAmount, c.frequency, c.currency)} · run by {c.organiser}{c.area ? ` · ${c.area}` : ''}</Text>
              {c.publicSummary ? <Text style={s.body}>{c.publicSummary}</Text> : null}
              {c.requirements ? <Text style={s.body}>To join: {c.requirements}</Text> : null}
              <Text style={s.hint}>{c.memberCount} member{c.memberCount === 1 ? '' : 's'}{c.spotsLeft !== null ? ` · ${c.spotsLeft} left` : ''}</Text>
              {action.note ? <Text style={s.hint}>{action.note}</Text> : null}
              <Button label={action.label} disabled={!action.canRequest} onPress={() => { setError(null); setMessage(''); setAsking(c); }} />
            </Card>
          );
        })}
      {list.data && list.data.totalPages > 1 ? (
        <View style={s.chips}>
          <Button label="Previous" variant="ghost" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Text style={s.hint}>Page {list.data.page + 1} of {list.data.totalPages}</Text>
          <Button label="Next" variant="ghost" disabled={list.data.page + 1 >= list.data.totalPages} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
      <Button label="I have an invite code" variant="secondary" onPress={() => router.push('/stokvel/join')} />
      <Card>
        <Text style={s.title}>My requests</Text>
        {!mine.data || mine.data.length === 0 ? <Text style={s.hint}>You have not asked to join any stokvel.</Text> : mine.data.map((r) => (
          <View key={r.requestId} style={s.row} accessible accessibilityLabel={`${r.stokvelName}, ${requestStatusLabel(r.status)}`}>
            <View style={{ flex: 1 }}>
              <Text style={s.body}>{r.stokvelName}</Text>
              <Text style={s.hint}>{formatWhen(r.createdAt)}{r.decisionNote ? ` — ${r.decisionNote}` : ''}</Text>
              {r.canCancel ? <Button label="Withdraw" variant="ghost" disabled={guard.loading} onPress={() => withdraw(r.circleId, r.requestId)} /> : null}
              {r.status === 'APPROVED' ? <Button label="Open" variant="ghost" onPress={() => router.push(`/stokvel/${r.circleId}`)} /> : null}
            </View>
            <StatusPill label={requestStatusLabel(r.status)} tone={requestStatusTone(r.status)} />
          </View>
        ))}
      </Card>
      <ConfirmDialog visible={!!asking} title={asking ? `Ask to join ${asking.name}?` : ''}
        message={asking ? `The organisers will see your name and decide. You are not a member until someone approves.\n\nContribution: ${contributionSummary(asking.contributionAmount, asking.frequency, asking.currency)}${asking.requirements ? `\nRequirements: ${asking.requirements}` : ''}` : ''}
        confirmLabel="Send request" loading={guard.loading} onConfirm={send} onCancel={() => setAsking(null)} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[1] },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink, marginBottom: spacing[1] },
  body: { fontSize: fontSize.base, color: colors.ink, marginVertical: spacing[1] },
  hint: { fontSize: fontSize.xs, color: colors.muted, marginVertical: 2 },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginVertical: spacing[2], alignItems: 'center' },
  row: { flexDirection: 'row', gap: spacing[3], paddingVertical: spacing[2], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
});
