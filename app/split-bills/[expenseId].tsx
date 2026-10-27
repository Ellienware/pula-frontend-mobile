import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Badge, Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatMoney } from '../../components/MoneyDisplay';
import { SplitBillSheet } from '../../components/SplitBillSheet';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import {
  SIMULATED_NOTE, describeSplitError, minorToDecimal, shareStatusLabel, shareStatusTone, splitTypeLabel, stateLabel, stateTone,
} from '../../lib/splitBillLogic';
import { useGuard } from '../../lib/useGuard';
import { splitBillApi } from '../../services/splitBillApi';
import type { ExpenseShareResponse } from '../../types/splitBill';

const TONES = {
  success: { fg: colors.successStrong, bg: colors.successSoft },
  pending: { fg: colors.warning, bg: colors.warningSoft },
  failed: { fg: colors.dangerStrong, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.cardSunken },
  neutral: { fg: colors.muted, bg: colors.cardSunken },
} as const;

type Pending =
  | { kind: 'pay' | 'refund'; share: ExpenseShareResponse }
  | { kind: 'dispute' | 'decline'; share: ExpenseShareResponse }
  | { kind: 'cancel' };

function friendly(err: unknown): string {
  if (err instanceof ApiError) return describeSplitError({ status: err.status, message: err.message, code: (err.body as { code?: string } | null)?.code });
  if (err instanceof NetworkError) return err.message;
  return 'Something went wrong. Nothing was taken.';
}

/**
 * One expense. Every button shown here is one the SERVER says this person may use. Accepting, disputing and declining never move
 * money; paying and refunding each open a confirmation that names the amount, the other person and that it is simulated.
 */
export default function SplitBillDetailScreen() {
  const { expenseId } = useLocalSearchParams<{ expenseId: string }>();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['split-bill', expenseId], queryFn: () => splitBillApi.get(expenseId) });
  const history = useQuery({ queryKey: ['split-bill-history', expenseId], queryFn: () => splitBillApi.history(expenseId) });
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [editing, setEditing] = useState(false);
  const guard = useGuard();

  const e = query.data;
  async function refresh() {
    await Promise.all([query.refetch(), history.refetch()]);
    queryClient.invalidateQueries({ queryKey: ['split-bills'] });
    if (e) queryClient.invalidateQueries({ queryKey: ['circle-expenses', e.circleId] });
  }
  async function run(fn: () => Promise<unknown>, done?: string) {
    setError(null); setNotice(null);
    await guard.run(async () => {
      try { await fn(); if (done) setNotice(done); setPending(null); setReason(''); } catch (err) { setError(friendly(err)); setPending(null); }
      await refresh();
    });
  }

  if (query.isLoading) return <LoadingState />;
  if (query.isError || !e) return <ErrorState message="Couldn't load this expense." onRetry={query.refetch} error={query.error} />;
  const money = (n: number) => formatMoney(n, e.currency);
  const confirmBody = (s: ExpenseShareResponse) => ({ confirm: true as const, expectedAmount: minorToDecimal(s.amountMinor), expectedCurrency: e.currency });
  const st = TONES[stateTone(e.settlementState)];

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={refresh} />}>
      <Stack.Screen options={{ headerShown: true, title: e.description, headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={styles.notice}>{e.simulatedNotice || SIMULATED_NOTE}</Text>

      <Card>
        <View style={styles.row}>
          <Text style={styles.h}>{e.description}</Text>
          <Badge label={stateLabel(e.settlementState)} fg={st.fg} bg={st.bg} />
        </View>
        <Text style={styles.meta}>Paid by {e.paidByName} · recorded by {e.createdByName} · {splitTypeLabel(e.splitType)} split</Text>
        {e.dueDate ? <Text style={styles.meta}>Due {e.dueDate}</Text> : null}
        {e.note ? <Text style={styles.body}>{e.note}</Text> : null}
        <View style={styles.totals}>
          <Text style={styles.meta}>Recorded cost: {money(e.recordedAmount)}</Text>
          <Text style={styles.meta}>Moved by demo wallet: {money(e.transferredAmount)}</Text>
          {e.externalSettledAmount > 0 && <Text style={styles.meta}>Repaid outside PULA: {money(e.externalSettledAmount)}</Text>}
          {e.refundedAmount > 0 && <Text style={styles.meta}>Returned by demo wallet: {money(e.refundedAmount)}</Text>}
          <Text style={styles.meta}>Still owed: {money(e.outstandingAmount)}</Text>
        </View>
        {e.status === 'CANCELLED' && <Text style={styles.error}>Cancelled{e.cancelReason ? `: ${e.cancelReason}` : ''}. History is kept.</Text>}
      </Card>

      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      {notice ? <Text style={styles.ok} accessibilityRole="alert">{notice}</Text> : null}

      {e.items.map((i) => (
        <Text key={i.id} style={styles.meta}>{i.name} · {i.assigneeNames.join(', ')} · {money(i.amount)}</Text>
      ))}

      {e.shares.map((s) => {
        const tone = TONES[shareStatusTone(s.status, s.overdue)];
        return (
          <Card key={s.id} sunken>
            <View style={styles.row}>
              <Text style={styles.title}>{s.debtorName}{s.mine ? ' (you)' : ''}{s.debtorFormerMember ? ' · left the circle' : ''}</Text>
              <Text style={styles.title}>{money(s.amount)}</Text>
            </View>
            <View style={{ alignSelf: 'flex-start', marginTop: spacing[1] }}>
              <Badge label={s.overdue ? 'Overdue' : shareStatusLabel(s.status, s.settlementMethod)} fg={tone.fg} bg={tone.bg} />
            </View>
            {s.responseNote ? <Text style={styles.meta}>“{s.responseNote}”</Text> : null}
            {s.ledgerReference ? <Text style={styles.meta}>Demo-wallet transfer {s.ledgerReference}</Text> : null}
            {s.refundReference ? <Text style={styles.meta}>Returned by transfer {s.refundReference}</Text> : null}
            {s.payBlockedReason ? <Text style={styles.error}>{s.payBlockedReason}</Text> : null}
            <View style={styles.actions}>
              {s.canAccept && <Button label="Accept" variant="secondary" disabled={guard.loading} onPress={() => run(() => splitBillApi.accept(s.id), 'Accepted. Nothing was taken from your wallet.')} />}
              {s.canPay && <Button label={`Pay ${money(s.amount)} from demo wallet`} disabled={guard.loading} onPress={() => setPending({ kind: 'pay', share: s })} />}
              {s.canDispute && <Button label="Dispute" variant="ghost" onPress={() => { setReason(''); setPending({ kind: 'dispute', share: s }); }} />}
              {s.canDecline && <Button label="Decline" variant="ghost" onPress={() => { setReason(''); setPending({ kind: 'decline', share: s }); }} />}
              {s.canReopen && <Button label="Ask again" variant="secondary" disabled={guard.loading} onPress={() => run(() => splitBillApi.reopen(s.id), 'Asked again.')} />}
              {s.canMarkReceived && <Button label="Repaid outside PULA" variant="ghost" disabled={guard.loading} onPress={() => run(() => splitBillApi.markReceived(s.id), 'Recorded as repaid outside PULA. No demo funds moved.')} />}
              {s.canRetractReceived && <Button label="Retract repaid record" variant="ghost" disabled={guard.loading} onPress={() => run(() => splitBillApi.retractReceived(s.id), 'Record retracted.')} />}
              {s.canRefund && <Button label={`Refund ${s.debtorName}`} variant="ghost" onPress={() => setPending({ kind: 'refund', share: s })} />}
            </View>
          </Card>
        );
      })}

      <View style={styles.actions}>
        {e.canEdit && <Button label="Edit" variant="secondary" onPress={() => setEditing(true)} />}
        {e.canCancel && <Button label="Cancel expense" variant="danger" onPress={() => { setReason(''); setPending({ kind: 'cancel' }); }} />}
        <Button label={showHistory ? 'Hide history' : `History (${history.data?.length ?? 0})`} variant="ghost" onPress={() => setShowHistory((v) => !v)} />
      </View>
      {!e.canCancel && e.cancelBlockedReason ? <Text style={styles.meta}>{e.cancelBlockedReason}</Text> : null}
      {showHistory && (history.data ?? []).map((h) => (
        <View key={h.id}>
          <Text style={styles.meta}>{new Date(h.createdAt).toLocaleString()} · {h.actorName}</Text>
          <Text style={styles.body}>{h.details || h.eventType}{h.ledgerReference ? ` (${h.ledgerReference})` : ''}</Text>
        </View>
      ))}

      <ConfirmDialog
        visible={pending?.kind === 'pay'}
        title="Pay from your demo wallet?"
        message={pending?.kind === 'pay'
          ? `${SIMULATED_NOTE}\n\nFor: ${e.description}\nYou pay: ${money(pending.share.amount)}\nTo: ${e.paidByName}\nFrom: your PULA Money demo wallet`
          : undefined}
        confirmLabel="Confirm and pay"
        loading={guard.loading}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending?.kind !== 'pay') return;
          const s = pending.share;
          run(async () => {
            const r = await splitBillApi.pay(s.id, confirmBody(s));
            setNotice(r.replayed ? 'Already paid; nothing was taken again.' : `Paid ${money(s.amount)} (simulated).`);
          });
        }}
      />
      <ConfirmDialog
        visible={pending?.kind === 'refund'}
        title="Return this payment?"
        message={pending?.kind === 'refund'
          ? `${SIMULATED_NOTE}\n\nThis sends ${money(pending.share.amount)} back to ${pending.share.debtorName} from your demo wallet. You need enough demo funds: PULA never creates funds that were already spent.`
          : undefined}
        confirmLabel="Confirm refund"
        loading={guard.loading}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending?.kind !== 'refund') return;
          const s = pending.share;
          run(async () => { await splitBillApi.refund(s.id, confirmBody(s)); setNotice('Refunded (simulated).'); });
        }}
      />

      {(pending?.kind === 'dispute' || pending?.kind === 'decline' || pending?.kind === 'cancel') && (
        <Card>
          <Text style={styles.title}>{pending.kind === 'dispute' ? 'What looks wrong? (required)' : 'Reason (optional)'}</Text>
          <TextInput style={styles.input} value={reason} onChangeText={setReason} maxLength={300} multiline accessibilityLabel="Reason" />
          <View style={styles.actions}>
            <Button label="Back" variant="ghost" onPress={() => setPending(null)} />
            <Button
              label="Confirm"
              variant={pending.kind === 'cancel' ? 'danger' : 'primary'}
              disabled={guard.loading || (pending.kind === 'dispute' && !reason.trim())}
              onPress={() => {
                const p = pending;
                if (p.kind === 'cancel') return run(() => splitBillApi.cancel(e.circleId, e.id, reason.trim() || undefined), 'Expense cancelled.');
                if (p.kind === 'dispute') return run(() => splitBillApi.dispute(p.share.id, reason.trim()), 'Disputed. The creator has been told.');
                return run(() => splitBillApi.decline(p.share.id, reason.trim() || undefined), 'Declined.');
              }}
            />
          </View>
        </Card>
      )}

      <SplitBillSheet visible={editing} circleId={e.circleId} existing={e} currencyCode={e.currency}
        onClose={() => { setEditing(false); refresh(); }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  notice: { fontSize: fontSize.sm, color: colors.warning, backgroundColor: colors.warningSoft, padding: spacing[3], borderRadius: radius.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[2] },
  h: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, flex: 1 },
  title: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  meta: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  body: { fontSize: fontSize.base, color: colors.ink },
  totals: { marginTop: spacing[3] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[2] },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
  ok: { color: colors.successStrong, fontSize: fontSize.sm },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3], marginTop: spacing[2], backgroundColor: colors.paper, color: colors.ink, minHeight: 60 },
});
