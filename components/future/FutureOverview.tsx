import { router } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { Card } from '../Card';
import { EmptyState } from '../States';
import { formatMoney } from '../MoneyDisplay';
import { ProgressBar } from '../ProgressBar';
import type { FutureDashboard, FutureGoal } from '../../services/futureApi';
import { categoryLabel, goalStatusLabel, planStatusLabel, progressPercent, SCOPE_LABEL } from '../../lib/futureLogic';
import { FutureReminders } from './FutureReminders';
import { futureStyles as s, Hint } from './ui';

export function FutureOverview({ data, currency, goTo }: { data: FutureDashboard; currency: string; goTo: (t: string) => void }) {
  if (data.goals.length === 0 && data.plans.length === 0) {
    return (
      <EmptyState
        title="Plan your first goal"
        description="Goals live inside a Circle — a personal goal is a Circle with only you in it. Create one, then come back to plan how to reach it."
        actionLabel="Create a goal"
        onAction={() => router.push('/')}
      />
    );
  }
  const personal = data.goals.filter((g) => g.scope === 'PERSONAL');
  const group = data.goals.filter((g) => g.scope === 'GROUP_TRACKED');
  return (
    <View style={s.stack}>
      <GoalSection title="Personal goals" goals={personal} currency={currency} />
      <GoalSection title="Community and stokvel goals" goals={group} currency={currency} />
      <Card style={s.stack}>
        <Text style={s.heading}>Allocation plans</Text>
        {data.plans.length === 0 ? (
          <Hint>No plans yet. A plan only proposes how income could be divided — it never moves money.</Hint>
        ) : (
          data.plans.map((p) => <Text key={p.id} style={s.body}>{p.name} — {planStatusLabel(p.status)}</Text>)
        )}
        <Text style={s.strong} onPress={() => goTo('allocation')} accessibilityRole="button">Open Smart Allocation →</Text>
      </Card>
      <FutureReminders />
      {data.disclosures.map((d) => <Hint key={d}>{d}</Hint>)}
    </View>
  );
}

function GoalSection({ title, goals, currency }: { title: string; goals: FutureGoal[]; currency: string }) {
  if (goals.length === 0) return null;
  return (
    <View style={s.stack}>
      <Text style={s.heading}>{title}</Text>
      {goals.map((g) => (
        <Card key={g.goalId} style={s.stack}>
          <Text style={s.strong}>{g.title}</Text>
          <Text style={s.badge}>{categoryLabel(g.category)}</Text>
          <ProgressBar percent={progressPercent(g.recordedProgress, g.targetAmount)} tone="teal" />
          <Text style={s.body}>
            Recorded progress {formatMoney(g.recordedProgress, currency)} of {formatMoney(g.targetAmount, currency)} · Remaining {formatMoney(g.remaining, currency)}
          </Text>
          {g.scope === 'GROUP_TRACKED' && (
            <Text style={s.body}>Your own recorded contributions: {formatMoney(g.myRecordedContributions, currency)}</Text>
          )}
          <Hint>{SCOPE_LABEL[g.scope]} — {g.progressNote}</Hint>
          {g.deadline ? <Hint>Target date {g.deadline}</Hint> : null}
          {g.status !== 'ACTIVE' ? <Hint>{goalStatusLabel(g.status)}</Hint> : null}
          <Text style={s.strong} onPress={() => router.push(`/circle/${g.circleId}`)} accessibilityRole="link">Open circle →</Text>
          {g.saveToBuy ? <Text style={s.strong} onPress={() => router.push('/save-to-buy')} accessibilityRole="link">Open Save-to-Buy →</Text> : null}
        </Card>
      ))}
    </View>
  );
}
