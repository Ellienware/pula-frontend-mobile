import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { Card } from '../Card';
import { EmptyState, LoadingState } from '../States';
import { formatMoney } from '../MoneyDisplay';
import { ProgressBar } from '../ProgressBar';
import { futureApi } from '../../services/futureApi';
import { describeFutureError, progressPercent } from '../../lib/futureLogic';
import { ErrorText, futureStyles as s, Hint } from './ui';

const yn = (v: boolean) => (v ? 'Yes' : 'No');

/** Read-only. What you can do depends on your role in each stokvel; nothing here bypasses its approval rules. */
export function FutureStokvels({ currency }: { currency: string }) {
  const q = useQuery({ queryKey: ['future-stokvels'], queryFn: futureApi.stokvels, staleTime: 0, gcTime: 0 });
  if (q.isPending) return <LoadingState />;
  if (q.isError || !q.data) return <ErrorText>{describeFutureError(q.error)}</ErrorText>;
  if (q.data.length === 0) {
    return <EmptyState title="No stokvels yet" description="Stokvels you join will appear here with your role and your own obligation." />;
  }
  return (
    <View style={s.stack}>
      {q.data.map((v) => (
        <Card key={v.circleId} style={s.stack}>
          <Text style={s.strong}>{v.name}</Text>
          <Text style={s.badge}>{v.myRole.toLowerCase()}</Text>
          {v.contributionAmount != null ? (
            <Text style={s.body}>
              Your agreed contribution: {formatMoney(v.contributionAmount, currency)} {v.contributionFrequency ? v.contributionFrequency.toLowerCase() : ''}
              {v.currentPeriodEnds ? ` · current period ends ${v.currentPeriodEnds}` : ''}
            </Text>
          ) : null}
          {v.groupRecordedProgress != null && v.groupTarget != null ? (
            <View style={s.stack}>
              <ProgressBar percent={progressPercent(v.groupRecordedProgress, v.groupTarget)} tone="teal" />
              <Text style={s.body}>Group-tracked progress {formatMoney(v.groupRecordedProgress, currency)} of {formatMoney(v.groupTarget, currency)} — the stokvel's total, not your balance.</Text>
              <Text style={s.body}>Your own recorded contributions: {formatMoney(v.myRecordedContributions ?? 0, currency)}</Text>
            </View>
          ) : null}
          <Hint>
            With your role you can: create requests — {yn(v.permissions.canCreateRequest)}; vote — {yn(v.permissions.canVote)}; record payouts — {yn(v.permissions.canRecordPayout)}; change settings — {yn(v.permissions.canUpdateSettings)}.
          </Hint>
          {v.notes.map((n) => <Hint key={n}>{n}</Hint>)}
          <Text style={s.strong} onPress={() => router.push(`/circle/${v.circleId}`)} accessibilityRole="link">Open stokvel →</Text>
        </Card>
      ))}
    </View>
  );
}
