import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { LabeledInput } from '../../components/wallet/shared';
import { formatWhen } from '../../components/wallet/rows';
import { colors, fontSize, spacing } from '../../constants/theme';
import {
  FUNDS_NOTICE, acceptOutcomeMessage, contributionSummary, extractInviteCode, friendlyMembershipError, type AcceptInviteResult, type InvitePreview,
} from '../../lib/stokvelMembership';
import { useGuard } from '../../lib/useGuard';
import { membershipErrorOf, stokvelMembershipApi } from '../../services/stokvelMembershipApi';

/**
 * Join with an invite code or link (route /stokvel/join, deep link momocircle://stokvel/join?code=...). Opening a code only previews
 * the stokvel and adds nobody: the person reviews it, then explicitly confirms. The server validates expiry, revocation, use limits
 * and capacity and decides whether it joins immediately or only creates a request for approval.
 */
export default function JoinStokvel() {
  const router = useRouter();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ code?: string }>();
  const [text, setText] = useState(params.code ?? '');
  const [code, setCode] = useState<string | null>(null);
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [result, setResult] = useState<AcceptInviteResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const open = useGuard();
  const accept = useGuard();

  const openCode = useCallback(async (raw: string) => {
    setError(null); setPreview(null); setResult(null); setCode(null);
    const c = extractInviteCode(raw);
    if (!c) { setError('That does not look like an invite code. It has 16 letters and numbers, like ABCD-1234-EFGH-5678.'); return; }
    await open.run(async () => {
      try { setPreview(await stokvelMembershipApi.preview(c)); setCode(c); } catch (e) { setError(friendlyMembershipError(membershipErrorOf(e))); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (params.code) { setText(params.code); openCode(params.code); } }, [params.code, openCode]);

  async function confirm() {
    if (!code) return;
    await accept.run(async () => {
      try { setResult(await stokvelMembershipApi.accept(code)); setConfirming(false); await qc.invalidateQueries({ queryKey: ['circles'] }); await qc.invalidateQueries({ queryKey: ['stokvel-my-requests'] }); }
      catch (e) { setConfirming(false); setError(friendlyMembershipError(membershipErrorOf(e))); }
    });
  }

  return (
    <ScrollView style={s.flex} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Join with an invite', headerStyle: { backgroundColor: colors.paper } }} />
      <Card>
        <LabeledInput label="Invite code or link" value={text} onChangeText={setText} placeholder="ABCD-1234-EFGH-5678" autoCapitalize="characters" spellCheck={false}
          hint="Opening a code only shows you the stokvel. You join when you confirm." />
        <Button label="Open invite" loading={open.loading} onPress={() => openCode(text)} />
      </Card>
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      {preview && !result ? (
        <Card>
          <Text style={s.title}>{preview.stokvelName}</Text>
          <Text style={s.hint}>Run by {preview.organiser} · {contributionSummary(preview.contributionAmount, preview.frequency, preview.currency)}</Text>
          {preview.publicSummary ? <Text style={s.body}>{preview.publicSummary}</Text> : null}
          {preview.requirements ? <Text style={s.body}>To join: {preview.requirements}</Text> : null}
          <Text style={s.hint}>{preview.memberCount} member{preview.memberCount === 1 ? '' : 's'}{preview.maxMembers ? ` of ${preview.maxMembers}` : ''} · valid until {formatWhen(preview.expiresAt)}</Text>
          <Text style={s.hint}>{FUNDS_NOTICE}</Text>
          {preview.alreadyMember ? <Text style={s.body}>You are already a member.</Text> : (
            <>
              <Text style={s.body}>{preview.requiresApproval ? 'An organiser will need to approve you after you accept.' : 'You become a member as soon as you accept.'}</Text>
              <Button label={preview.requiresApproval ? 'Ask to join' : 'Join this stokvel'} onPress={() => setConfirming(true)} />
            </>
          )}
        </Card>
      ) : null}
      {result ? (
        <Card>
          <Text accessibilityRole="alert" style={s.success}>{acceptOutcomeMessage(result)}</Text>
          {result.stokvelId ? <Button label="Open stokvel" onPress={() => router.replace(`/stokvel/${result.stokvelId}`)} />
            : <Button label="See my requests" variant="secondary" onPress={() => router.replace('/stokvel/discover')} />}
        </Card>
      ) : null}
      <ConfirmDialog visible={confirming && !!preview} title={preview ? (preview.requiresApproval ? `Ask to join ${preview.stokvelName}?` : `Join ${preview.stokvelName}?`) : ''}
        message={preview ? `${preview.requiresApproval ? 'Your request goes to the organisers. You are a member only once they approve.' : 'You will become a member straight away.'}\n\nContribution: ${contributionSummary(preview.contributionAmount, preview.frequency, preview.currency)}` : ''}
        confirmLabel={preview?.requiresApproval ? 'Send request' : 'Join'} loading={accept.loading} onConfirm={confirm} onCancel={() => setConfirming(false)} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  body: { fontSize: fontSize.base, color: colors.ink, marginVertical: spacing[1] },
  hint: { fontSize: fontSize.xs, color: colors.muted, marginVertical: 2 },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  success: { fontSize: fontSize.base, color: colors.successStrong, marginBottom: spacing[2] },
});
