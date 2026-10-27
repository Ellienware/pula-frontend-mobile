import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../../components/States';
import { StatusPill, formatWhen } from '../../components/wallet/rows';
import { LabeledInput } from '../../components/wallet/shared';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import {
  FUNDS_NOTICE, appInviteLink, friendlyMembershipError, inviteStatusLabel, inviteStatusTone, requestStatusLabel, requestStatusTone,
  settingsToDraft, toSettingsPayload, validateSettings, type CreatedInviteLink, type InviteLink, type JoinRequest, type SettingsDraft, type SettingsErrors,
} from '../../lib/stokvelMembership';
import { useGuard } from '../../lib/useGuard';
import { membershipErrorOf, stokvelMembershipApi } from '../../services/stokvelMembershipApi';

/**
 * Owner/admin only (the server enforces it on every call): who can find this stokvel, invite links, and the queue of membership
 * requests. People are added only by approving a request or by a valid invite; this screen adds nobody by itself.
 */
export default function StokvelMembership() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ['stokvel-settings', id], queryFn: () => stokvelMembershipApi.settings(id) });
  const links = useQuery({ queryKey: ['stokvel-links', id], queryFn: () => stokvelMembershipApi.links(id) });
  const requests = useQuery({ queryKey: ['stokvel-join-requests', id], queryFn: () => stokvelMembershipApi.requests(id) });
  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [created, setCreated] = useState<CreatedInviteLink | null>(null);
  const [days, setDays] = useState(7);
  const [uses, setUses] = useState(1);
  const [decision, setDecision] = useState<{ request: JoinRequest; action: 'approve' | 'reject' } | null>(null);
  const [revoking, setRevoking] = useState<InviteLink | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const guard = useGuard();

  useEffect(() => { if (settings.data && !draft) setDraft(settingsToDraft(settings.data)); }, [settings.data, draft]);

  const refresh = () => Promise.all(['stokvel-settings', 'stokvel-links', 'stokvel-join-requests'].map((k) => qc.invalidateQueries({ queryKey: [k, id] })));
  const fail = (e: unknown) => setMessage(friendlyMembershipError(membershipErrorOf(e)));

  if (settings.isLoading || links.isLoading || requests.isLoading) return <LoadingState />;
  if (settings.isError || links.isError || requests.isError || !settings.data || !links.data || !requests.data || !draft) {
    return <ErrorState message="Could not load membership settings. Only the owner or an admin can manage them." onRetry={() => { settings.refetch(); links.refetch(); requests.refetch(); }} />;
  }
  const data = settings.data;
  const pending = requests.data.filter((r) => r.status === 'PENDING');
  const history = requests.data.filter((r) => r.status !== 'PENDING');
  const set = <K extends keyof SettingsDraft>(k: K, v: SettingsDraft[K]) => { setDraft({ ...draft, [k]: v }); setErrors({}); };

  const save = () => guard.run(async () => {
    const found = validateSettings(draft, data.memberCount);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try { await stokvelMembershipApi.saveSettings(id, toSettingsPayload(draft)); setMessage('Settings saved.'); await refresh(); } catch (e) { fail(e); }
  });
  const makeLink = () => guard.run(async () => {
    try { setCreated(await stokvelMembershipApi.createLink(id, days, uses)); await refresh(); } catch (e) { fail(e); }
  });
  const decide = () => guard.run(async () => {
    if (!decision) return;
    try {
      if (decision.action === 'approve') await stokvelMembershipApi.approve(id, decision.request.requestId);
      else await stokvelMembershipApi.reject(id, decision.request.requestId);
      setDecision(null); await refresh(); await qc.invalidateQueries({ queryKey: ['stokvel-members', id] });
    } catch (e) { setDecision(null); fail(e); }
  });
  const revoke = () => guard.run(async () => {
    if (!revoking) return;
    try { await stokvelMembershipApi.revokeLink(id, revoking.linkId); setRevoking(null); await refresh(); } catch (e) { setRevoking(null); fail(e); }
  });

  return (
    <ScrollView style={s.flex} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Join & invites', headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={s.hint}>{FUNDS_NOTICE}</Text>
      {message ? <Text accessibilityRole="alert" style={s.notice}>{message}</Text> : null}

      <Card>
        <Text style={s.title}>Membership requests{pending.length ? ` (${pending.length} waiting)` : ''}</Text>
        {pending.length === 0 ? <Text style={s.hint}>No requests waiting. People who ask to join appear here.</Text> : pending.map((r) => (
          <View key={r.requestId} style={s.row} accessible accessibilityLabel={`${r.applicantName} asked to join`}>
            <View style={{ flex: 1 }}>
              <Text style={s.body}>{r.applicantName}</Text>
              <Text style={s.hint}>{r.source === 'INVITE_LINK' ? 'Used an invite link' : 'Found you in Discover'} · {formatWhen(r.createdAt)}</Text>
              {r.message ? <Text style={s.body}>“{r.message}”</Text> : null}
              <View style={s.chips}>
                <Button label="Approve" onPress={() => setDecision({ request: r, action: 'approve' })} />
                <Button label="Decline" variant="ghost" onPress={() => setDecision({ request: r, action: 'reject' })} />
              </View>
            </View>
          </View>
        ))}
        {history.map((r) => (
          <View key={r.requestId} style={s.row}>
            <Text style={[s.hint, { flex: 1 }]}>{r.applicantName}{r.decidedByName ? ` · by ${r.decidedByName}` : ''}</Text>
            <StatusPill label={requestStatusLabel(r.status)} tone={requestStatusTone(r.status)} />
          </View>
        ))}
      </Card>

      <Card>
        <Text style={s.title}>Invite links</Text>
        <Text style={s.hint}>A code lets someone join {data.inviteRequiresApproval ? 'by asking for approval' : 'straight away'}. Codes are shown once, expire, and can be revoked.</Text>
        <Text style={s.label}>Valid for (days)</Text>
        <View style={s.chips}>{[1, 3, 7, 14, 30].map((n) => <Button key={n} label={String(n)} variant={days === n ? 'primary' : 'ghost'} onPress={() => setDays(n)} />)}</View>
        <Text style={s.label}>Number of people</Text>
        <View style={s.chips}>{[1, 5, 10, 25, 50].map((n) => <Button key={n} label={String(n)} variant={uses === n ? 'primary' : 'ghost'} onPress={() => setUses(n)} />)}</View>
        <Button label="Create invite link" loading={guard.loading} onPress={makeLink} />
        {created ? (
          <View style={s.reveal} accessible accessibilityRole="alert">
            <Text style={s.body}>Copy or share this now. It is shown only once.</Text>
            <Text selectable style={s.code}>{created.code}</Text>
            <Button label="Share link" variant="secondary" onPress={() => Share.share({ message: `Join my stokvel on PULA: ${appInviteLink('momocircle', created.code)}\nOr enter the code ${created.code}` })} />
            <Pressable onPress={() => setCreated(null)} accessibilityRole="button"><Text style={s.hint}>I have saved it</Text></Pressable>
          </View>
        ) : null}
        {links.data.map((l) => (
          <View key={l.linkId} style={s.row} accessible accessibilityLabel={`Invite ending ${l.codeHint}, ${inviteStatusLabel(l.status)}`}>
            <View style={{ flex: 1 }}>
              <Text style={s.body}>…{l.codeHint}</Text>
              <Text style={s.hint}>{l.uses} of {l.maxUses} used · expires {formatWhen(l.expiresAt)}{l.requiresApproval ? ' · needs approval' : ''}</Text>
              {l.status === 'ACTIVE' ? <Button label="Revoke" variant="ghost" onPress={() => setRevoking(l)} /> : null}
            </View>
            <StatusPill label={inviteStatusLabel(l.status)} tone={inviteStatusTone(l.status)} />
          </View>
        ))}
      </Card>

      <Card>
        <Text style={s.title}>Who can find this stokvel</Text>
        <Text style={s.hint}>Private by default. A discoverable stokvel shows only the public card in Discover: never balances, members or notes.</Text>
        <Pressable onPress={() => set('discoverable', !draft.discoverable)} accessibilityRole="checkbox" accessibilityState={{ checked: draft.discoverable }} style={s.choice}>
          <Text style={s.choiceLabel}>{draft.discoverable ? '☑ ' : '☐ '}Let people find this stokvel in Discover</Text>
        </Pressable>
        <LabeledInput label="Public summary (shown on the card)" value={draft.publicSummary} multiline maxLength={300} onChangeText={(v) => set('publicSummary', v)} error={errors.publicSummary} />
        <LabeledInput label="Area (optional)" value={draft.area} maxLength={80} onChangeText={(v) => set('area', v)} error={errors.area} />
        <LabeledInput label="Member limit (optional)" keyboardType="number-pad" value={draft.maxMembers} onChangeText={(v) => set('maxMembers', v)} error={errors.maxMembers} />
        <LabeledInput label="What people should know before asking to join" value={draft.membershipRequirements} multiline maxLength={500}
          onChangeText={(v) => set('membershipRequirements', v)} error={errors.membershipRequirements} />
        <Pressable onPress={() => set('inviteRequiresApproval', !draft.inviteRequiresApproval)} accessibilityRole="checkbox" accessibilityState={{ checked: draft.inviteRequiresApproval }} style={s.choice}>
          <Text style={s.choiceLabel}>{draft.inviteRequiresApproval ? '☑ ' : '☐ '}People with an invite link still need my approval</Text>
        </Pressable>
        <Button label="Save" loading={guard.loading} onPress={save} />
      </Card>

      <ConfirmDialog visible={!!decision} destructive={decision?.action === 'reject'}
        title={decision?.action === 'approve' ? 'Approve this request?' : 'Decline this request?'}
        message={decision ? `${decision.request.applicantName}\n${decision.action === 'approve' ? 'They become a member straight away.' : 'They will be told it was not approved.'}` : ''}
        confirmLabel={decision?.action === 'approve' ? 'Approve' : 'Decline'} loading={guard.loading} onConfirm={decide} onCancel={() => setDecision(null)} />
      <ConfirmDialog visible={!!revoking} destructive title="Revoke this invite link?" message="Nobody will be able to use it again."
        confirmLabel="Revoke" loading={guard.loading} onConfirm={revoke} onCancel={() => setRevoking(null)} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[1] },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink, marginTop: spacing[2] },
  body: { fontSize: fontSize.base, color: colors.ink, marginVertical: 2 },
  hint: { fontSize: fontSize.xs, color: colors.muted, marginVertical: 2 },
  notice: { fontSize: fontSize.sm, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginVertical: spacing[2] },
  row: { flexDirection: 'row', gap: spacing[3], paddingVertical: spacing[2], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, alignItems: 'center' },
  reveal: { backgroundColor: colors.cardSunken, borderRadius: radius.md, padding: spacing[3], marginVertical: spacing[3], gap: spacing[2] },
  code: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  choice: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, padding: spacing[3], marginVertical: spacing[2], backgroundColor: colors.card },
  choiceLabel: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
});
