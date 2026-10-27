import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '../Button';
import { Card } from '../Card';
import { EmptyState } from '../States';
import { formatMoney } from '../MoneyDisplay';
import { futureApi, type FutureGoal, type Schedule } from '../../services/futureApi';
import { categoryLabel, describeFutureError, GOAL_CATEGORIES, goalStatusLabel, validateGoalForm } from '../../lib/futureLogic';
import { Chips, ErrorText, Field, futureStyles as s, Hint } from './ui';

const PRIORITIES = [
  { value: '', label: 'Not set' }, { value: 'LOW', label: 'Low' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'HIGH', label: 'High' },
];
const CATEGORY_OPTIONS = [{ value: '', label: 'Uncategorised' }, ...GOAL_CATEGORIES];
const FREQ = [{ value: 'MONTHLY', label: 'Monthly' }, { value: 'WEEKLY', label: 'Weekly' }];

export function FutureGoals({ goals, currency, onChanged }: { goals: FutureGoal[]; currency: string; onChanged: () => void }) {
  return (
    <View style={s.stack}>
      <CreateGoal goals={goals} onCreated={onChanged} />
      {goals.length === 0 ? <EmptyState title="No goals yet" description="Create your first goal above. It will appear here." /> : null}
      {goals.map((g) => <GoalCard key={g.goalId} goal={g} currency={currency} onChanged={onChanged} />)}
    </View>
  );
}

function CreateGoal({ goals, onCreated }: { goals: FutureGoal[]; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [circleId, setCircleId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const circles = [...new Map(goals.filter((g) => g.scope === 'GROUP_TRACKED').map((g) => [g.circleId, g.circleName] as const)).entries()];
  const create = useMutation({
    mutationFn: (t: string) => futureApi.createGoal({ title: title.trim(), targetAmount: t, deadline: deadline || undefined,
      category: category || undefined, priority: priority || undefined, circleId: circleId || undefined }),
    onSuccess: () => { setTitle(''); setTarget(''); setDeadline(''); setCategory(''); setPriority(''); setCircleId(''); setDone(true); setError(null); onCreated(); },
    onError: (e) => { setDone(false); setError(describeFutureError(e)); },
  });
  function submit() {
    setError(null); setDone(false);
    const v = validateGoalForm(title, target, deadline);
    if (!v.ok) return setError(v.error);
    create.mutate(v.target);
  }
  return (
    <Card style={s.stack}>
      <Text style={s.heading}>Create a goal</Text>
      <Hint>A goal is a target you track. Creating one does not move or reserve any money.</Hint>
      <Field label="Goal name" value={title} onChangeText={setTitle} keyboard="default" maxLength={255} />
      <Field label="Target amount" value={target} onChangeText={setTarget} />
      <Field label="Target date (optional, YYYY-MM-DD)" value={deadline} onChangeText={setDeadline} keyboard="default" maxLength={10} />
      <Chips label="Category" options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
      <Chips label="Priority" options={PRIORITIES} value={priority} onChange={setPriority} />
      <Chips label="Where" options={[{ value: '', label: 'Personal (just me)' }, ...circles.map(([id, name]) => ({ value: id, label: `Shared: ${name}` }))]}
        value={circleId} onChange={setCircleId} />
      <Hint>Shared goals can only be added by a Circle admin.</Hint>
      <Button label="Create goal" loading={create.isPending} onPress={submit} />
      {done ? <Hint>Goal created.</Hint> : null}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

function GoalCard({ goal, currency, onChanged }: { goal: FutureGoal; currency: string; onChanged: () => void }) {
  const [category, setCategory] = useState(goal.category ?? '');
  const [priority, setPriority] = useState(goal.priority ?? '');
  const [freq, setFreq] = useState<'WEEKLY' | 'MONTHLY'>('MONTHLY');
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = useMutation({
    mutationFn: () => futureApi.goalMeta(goal.goalId, { category: category || undefined, priority: priority || undefined }),
    onSuccess: () => { setSaved(true); setError(null); onChanged(); },
    onError: (e) => { setSaved(false); setError(describeFutureError(e)); },
  });
  const pause = useMutation({
    mutationFn: () => (goal.status === 'PAUSED' ? futureApi.resumeGoal(goal.goalId) : futureApi.pauseGoal(goal.goalId)),
    onSuccess: () => { setError(null); onChanged(); },
    onError: (e) => setError(describeFutureError(e)),
  });
  const estimate = useMutation({
    mutationFn: () => futureApi.schedule(goal.goalId, freq),
    onSuccess: (r) => { setSchedule(r); setError(null); },
    onError: (e) => setError(describeFutureError(e)),
  });

  return (
    <Card style={s.stack}>
      <Text style={s.strong}>{goal.title}</Text>
      <Text style={s.badge}>{categoryLabel(goal.category)}</Text>
      <Text style={s.body}>Target {formatMoney(goal.targetAmount, currency)} · Recorded {formatMoney(goal.recordedProgress, currency)}</Text>
      <Hint>{goalStatusLabel(goal.status)}</Hint>
      {goal.status === 'ACTIVE' || goal.status === 'PAUSED' ? (
        <View style={s.stack}>
          <Button label={goal.status === 'PAUSED' ? 'Resume goal' : 'Pause goal'} variant="ghost" loading={pause.isPending} onPress={() => pause.mutate()} />
          <Hint>Pausing only stops new contributions to this goal. Existing records are kept. Circle admins only.</Hint>
        </View>
      ) : null}
      <Chips label="Category" options={CATEGORY_OPTIONS} value={category} onChange={(v) => { setCategory(v); setSaved(false); }} />
      <Chips label="Priority" options={PRIORITIES} value={priority} onChange={(v) => { setPriority(v); setSaved(false); }} />
      <Button label="Save details" variant="secondary" loading={save.isPending} onPress={() => save.mutate()} />
      {saved ? <Hint>Saved. Only the label changed — no money was touched.</Hint> : null}
      <Hint>Only a Circle admin can change details. Target and progress are managed in the Circle.</Hint>

      <Chips label="Estimate a schedule" options={FREQ} value={freq} onChange={(v) => setFreq(v as 'WEEKLY' | 'MONTHLY')} />
      <Button label="Estimate" variant="ghost" loading={estimate.isPending} onPress={() => estimate.mutate()} />
      {schedule ? (
        <View style={s.stack} accessibilityLiveRegion="polite">
          <Text style={s.strong}>
            {schedule.suggestedPerPeriod != null
              ? `About ${formatMoney(schedule.suggestedPerPeriod, currency)} ${schedule.frequency === 'WEEKLY' ? 'a week' : 'a month'} over ${schedule.periods} ${schedule.frequency === 'WEEKLY' ? 'weeks' : 'months'}`
              : 'No schedule to suggest'}
          </Text>
          {schedule.warnings.map((w) => <Hint key={w}>{w}</Hint>)}
          {schedule.purchaseNote ? <Hint>{schedule.purchaseNote}</Hint> : null}
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
