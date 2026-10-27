import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { formatMoney } from '../../components/MoneyDisplay';
import { ProgressBar } from '../../components/ProgressBar';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { stokvelApi } from '../../services/stokvelApi';
import {
  canCreateStokvelRequest,
  canRecordStokvelPayout,
  canVoteOnStokvelRequest,
} from '../../types/stokvel';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';

const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/**
 * Stokvel screen. Buttons follow the viewer's role as a convenience; the backend re-checks every action and every
 * amount. Figures are tracked from confirmed contributions - PULA does not hold the money.
 */
export default function StokvelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [amount, setAmount] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const overview = useQuery({ queryKey: ['stokvel', id], queryFn: () => stokvelApi.overview(id) });
  const status = useQuery({ queryKey: ['stokvel-status', id], queryFn: () => stokvelApi.contributionStatus(id) });
  const requests = useQuery({ queryKey: ['stokvel-requests', id], queryFn: () => stokvelApi.requests(id) });
  const hasGoal = !!overview.data?.settings.goalId;
  const progress = useQuery({
    queryKey: ['stokvel-progress', id], queryFn: () => stokvelApi.progress(id), enabled: hasGoal,
  });
  const rotational = overview.data?.settings.stokvelType === 'ROTATIONAL';
  const rotation = useQuery({
    queryKey: ['stokvel-rotation', id], queryFn: () => stokvelApi.rotation(id), enabled: rotational,
  });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ['stokvel', id] });
    void qc.invalidateQueries({ queryKey: ['stokvel-status', id] });
    void qc.invalidateQueries({ queryKey: ['stokvel-requests', id] });
    void qc.invalidateQueries({ queryKey: ['stokvel-progress', id] });
    void qc.invalidateQueries({ queryKey: ['stokvel-rotation', id] });
  };

  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setNotice(null); refreshAll(); },
    onError: (e) => setNotice(message(e)),
  });

  if (overview.isLoading) return <LoadingState />;
  if (overview.isError || !overview.data) {
    return <ErrorState message={message(overview.error)} onRetry={() => overview.refetch()} />;
  }
  const o = overview.data;
  const role = o.viewerRole;
  const cur = o.currency;

  return (
    <>
      <Stack.Screen options={{ title: o.name }} />
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Members" variant="secondary" onPress={() => router.push({ pathname: '/stokvel/members', params: { id } })} />
        {role === 'OWNER' || role === 'ADMIN' ? <Button label="Join & invites" variant="secondary" onPress={() => router.push({ pathname: '/stokvel/membership', params: { id } })} /> : null}
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={overview.isRefetching} onRefresh={refreshAll} />}
      >
        <DemoPaymentNotice kind="contribution" />
        <Text style={styles.muted}>{o.fundsNotice}</Text>
        {notice && <Text style={styles.error}>{notice}</Text>}

        <Card>
          <Text style={styles.h}>Tracked contributions</Text>
          <Text style={styles.big}>{formatMoney(o.trackedContributions, cur)}</Text>
          <Text style={styles.muted}>
            Committed {formatMoney(o.trackedCommitted, cur)} · available to request {formatMoney(o.trackedAvailable, cur)}
          </Text>
          {progress.data && (
            <>
              <ProgressBar percent={progress.data.percent} />
              <Text style={styles.muted}>
                {progress.data.percent}% of {formatMoney(progress.data.target, cur)} ·{' '}
                {formatMoney(progress.data.remaining, cur)} to go
              </Text>
            </>
          )}
        </Card>

        <Card>
          <Text style={styles.h}>This period ({status.data?.periodStart} – {status.data?.periodEnd})</Text>
          {status.data?.currentPeriodMembers.map((m) => (
            <Text key={m.userId} style={styles.row}>
              {m.fullName}: {formatMoney(m.paid, cur)} · {m.status}
            </Text>
          ))}
          {!!status.data?.missed.length && (
            <Text style={styles.error}>
              {status.data.missed.length} missed contribution(s) in earlier periods
            </Text>
          )}
          <TextInput accessibilityLabel="Amount"
            style={styles.input}
            keyboardType="decimal-pad"
            placeholder="Amount"
            value={amount}
            onChangeText={setAmount}
          />
          <Button
            label="Contribute"
            disabled={!(Number(amount) > 0)}
            loading={run.isPending}
            onPress={() => {
              run.mutate(() => stokvelApi.contribute(id, Number(amount), newKey()));
              setAmount('');
            }}
          />
        </Card>

        {rotation.data && (
          <Card>
            <Text style={styles.h}>Rotation · cycle {rotation.data.currentCycleNumber}</Text>
            <Text style={styles.row}>
              Beneficiary: {rotation.data.currentBeneficiaryName ?? '-'}
              {rotation.data.upcomingBeneficiaryName ? ` · next ${rotation.data.upcomingBeneficiaryName}` : ''}
            </Text>
            <Text style={styles.muted}>
              {rotation.data.locked ? 'Order locked' : 'Order follows join order until the first payout'} ·
              collected {formatMoney(rotation.data.currentCycleCollected, cur)} of{' '}
              {formatMoney(rotation.data.currentCycleExpected, cur)}
            </Text>
            {rotation.data.order.map((s) => (
              <Text key={s.userId} style={styles.row}>
                {s.position}. {s.fullName}{s.paidOut ? ` (paid, cycle ${s.paidInCycle})` : ''}
              </Text>
            ))}
            {canRecordStokvelPayout(role) && !!rotation.data.currentBeneficiaryId && (
              <Button
                label={`Record payout for cycle ${rotation.data.currentCycleNumber}`}
                variant="secondary"
                loading={run.isPending}
                onPress={() => run.mutate(() => stokvelApi.recordPayout(id, rotation.data!.currentCycleNumber))}
              />
            )}
          </Card>
        )}

        <Text style={styles.h}>Requests</Text>
        {requests.data?.length === 0 && <Text style={styles.muted}>No requests yet.</Text>}
        {requests.data?.map((r) => (
          <Card key={r.id}>
            <Text style={styles.row}>
              {formatMoney(r.amount, r.currency)} · {r.type.replace(/_/g, ' ').toLowerCase()} · {r.status}
            </Text>
            <Text>{r.purpose}</Text>
            <Text style={styles.muted}>
              by {r.requesterName}{r.buyerName ? ` · buyer ${r.buyerName}` : ''} · {r.approvals}/{r.requiredApprovals} approvals
            </Text>
            {r.status === 'PENDING' && canVoteOnStokvelRequest(role, o.settings.membersCanVote) && (
              <View style={styles.actions}>
                <Button label="Approve" loading={run.isPending} onPress={() => run.mutate(() => stokvelApi.approve(id, r.id))} />
                <Button label="Reject" variant="secondary" loading={run.isPending} onPress={() => run.mutate(() => stokvelApi.reject(id, r.id))} />
              </View>
            )}
            {(r.status === 'PENDING' || r.status === 'APPROVED') && canCreateStokvelRequest(role) && (
              <Button label="Cancel request" variant="secondary" loading={run.isPending} onPress={() => run.mutate(() => stokvelApi.cancel(id, r.id))} />
            )}
            {r.status === 'APPROVED' && !!r.buyerName && (
              <Text style={styles.muted}>
                Approved. {r.buyerName} buys through normal PULA checkout; the order is then linked to this request.
              </Text>
            )}
          </Card>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3] },
  h: { fontSize: fontSize.lg, fontWeight: '700' },
  big: { fontSize: fontSize.xl, fontWeight: '700' },
  row: { fontSize: fontSize.md },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: spacing[2], marginVertical: spacing[2] },
  actions: { flexDirection: 'row', gap: spacing[2] },
});
