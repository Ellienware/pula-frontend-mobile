import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Text, View } from 'react-native';
import { Button } from '../Button';
import { Card } from '../Card';
import { formatMoney } from '../MoneyDisplay';
import { EmptyState, LoadingState } from '../States';
import { describeFutureError, itemKindLabel } from '../../lib/futureLogic';
import { planLineDescription, planNotes, planOutcome, planStatusWord } from '../../lib/planView';
import { futureApi, type FutureCalculation, type FuturePlan as Plan } from '../../services/futureApi';
import { ErrorText, futureStyles as s, Hint } from './ui';

/**
 * Read-only view of each plan and its latest saved result. Editing, items, status and running a calculation stay in
 * Smart Allocation. A plan is a planning estimate and never moves money.
 */
export function FuturePlan({ currency, goTo }: { currency: string; goTo: (tab: string) => void }) {
  const q = useQuery({
    queryKey: ['future-plan-view'],
    staleTime: 0,
    gcTime: 0,
    queryFn: async (): Promise<{ plan: Plan; calc: FutureCalculation | null }[]> => {
      const page = await futureApi.plans();
      return Promise.all(page.content.map(async (plan) => ({ plan, calc: await futureApi.history(plan.id).then((h) => h.content[0] ?? null).catch(() => null) })));
    },
  });
  const fmt = (n: number) => formatMoney(n, currency);

  if (q.isPending) return <LoadingState />;
  if (q.isError) {
    return (
      <View style={s.stack}>
        <ErrorText>{describeFutureError(q.error)}</ErrorText>
        <Button label="Try again" variant="secondary" onPress={() => void q.refetch()} />
      </View>
    );
  }
  if (q.data.length === 0) {
    return <EmptyState title="No plan yet" description="A plan describes how income could be divided between reserves, commitments and goals. Create one in Smart Allocation." actionLabel="Open Smart Allocation" onAction={() => goTo('allocation')} />;
  }

  return (
    <View style={s.stack}>
      {q.data.map(({ plan, calc }) => {
        const outcome = planOutcome(calc, fmt);
        const notes = planNotes(plan);
        return (
          <Card key={plan.id}>
            <View style={s.stack}>
              <Text style={s.heading} accessibilityRole="header">{plan.name}</Text>
              <Text style={s.badge}>{planStatusWord(plan.status)}</Text>
              <Hint>Planning estimate only. Nothing here moves money.</Hint>
              <Text style={s.body}>Reserves: {fmt(plan.effectiveReserves)}</Text>
              <Text style={s.body}>Commitments: {fmt(plan.effectiveCommitments)}</Text>
              <Text style={s.body}>Minimum buffer: {fmt(plan.minOperatingBuffer)}</Text>

              <Text style={s.strong}>Where it would go</Text>
              {plan.lines.length === 0 ? <Hint>No lines yet.</Hint> : plan.lines.map((l) => <Text key={l.id} style={s.body}>• {l.label}: {planLineDescription(l, fmt)}</Text>)}

              {plan.items.length > 0 ? (
                <>
                  <Text style={s.strong}>Set aside first</Text>
                  {plan.items.map((i) => <Text key={i.id} style={s.body}>• {itemKindLabel(i.kind)}: {i.label}, {fmt(i.amount)} ({i.treatedAs === 'RESERVE' ? 'reserve' : 'commitment'})</Text>)}
                </>
              ) : null}

              <Text style={s.strong}>Latest result</Text>
              <Text style={s.body} accessibilityRole="summary">{outcome.headline}</Text>
              <Hint>{outcome.detail}</Hint>
              {calc && calc.valid ? (
                <>
                  <Text style={s.body}>Income used: {fmt(calc.incomeBasis)}</Text>
                  <Text style={s.body}>Available: {fmt(calc.allocatable)}</Text>
                  <Text style={s.body}>Planned: {fmt(calc.totalAllocated)}</Text>
                  <Text style={s.body}>Not yet planned: {fmt(calc.remaining)}</Text>
                </>
              ) : null}
              {notes.map((n) => <Hint key={n}>{n}</Hint>)}
              <Button label="Edit or recalculate in Smart Allocation" variant="secondary" onPress={() => goTo('allocation')} />
            </View>
          </Card>
        );
      })}
    </View>
  );
}
