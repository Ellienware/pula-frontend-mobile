import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '../Button';
import { Card } from '../Card';
import { EmptyState, LoadingState } from '../States';
import { formatMoney } from '../MoneyDisplay';
import {
  futureApi, type BusinessSummary, type FutureCalculation, type FutureGoal, type FuturePlan, type IncomePreview, type LineType,
  type PlanLineInput,
} from '../../services/futureApi';
import {
  describeFutureError, incomeTrustLabel, INCOME_SOURCES, ITEM_KINDS, itemKindLabel, newCalcKey, parseNonNegativeAmount, parsePercent,
  percentHint, percentTotalBp, planStatusLabel, validateDateRange, type IncomeSourceKey,
} from '../../lib/futureLogic';
import { Chips, ErrorText, Field, futureStyles as s, Hint } from './ui';

interface LineDraft { goalId: string; label: string; type: LineType; value: string }
const blank = (): LineDraft => ({ goalId: '', label: '', type: 'PERCENT', value: '' });
const TYPES = [{ value: 'PERCENT', label: '% of income' }, { value: 'FIXED', label: 'Fixed amount' }];
const PLANS_KEY = ['future-plans'];

export function FutureAllocation({ goals, currency }: { goals: FutureGoal[]; currency: string }) {
  const qc = useQueryClient();
  // gcTime 0 / staleTime 0: planning data is always re-read, never shown from a cache as if it were current.
  const plans = useQuery({ queryKey: PLANS_KEY, queryFn: futureApi.plans, staleTime: 0, gcTime: 0 });
  const biz = useQuery({ queryKey: ['future-businesses'], queryFn: futureApi.businesses, staleTime: 0, gcTime: 0 });
  const refresh = () => qc.invalidateQueries({ queryKey: PLANS_KEY });
  return (
    <View style={s.stack}>
      <NewPlan goals={goals} businesses={biz.data ?? []} onCreated={refresh} />
      {plans.isPending ? <LoadingState /> : null}
      {plans.isError ? <ErrorText>{describeFutureError(plans.error)}</ErrorText> : null}
      {!plans.isError && plans.data && plans.data.content.length === 0
        ? <EmptyState title="No plans yet" description="Create a plan above. It only proposes amounts; it never moves money." /> : null}
      {!plans.isError && plans.data?.content.map((p) => <PlanCard key={p.id} plan={p} currency={currency} onChanged={refresh} />)}
    </View>
  );
}

function NewPlan({ goals, businesses, onCreated }: { goals: FutureGoal[]; businesses: BusinessSummary[]; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [businessId, setBusinessId] = useState('');
  const [reserves, setReserves] = useState('');
  const [commitments, setCommitments] = useState('');
  const [buffer, setBuffer] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([blank()]);
  const [error, setError] = useState<string | null>(null);

  const hint = percentHint(percentTotalBp(lines.filter((l) => l.type === 'PERCENT' && parsePercent(l.value).ok).map((l) => l.value)));
  const setLine = (i: number, patch: Partial<LineDraft>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const open = goals.filter((g) => g.status !== 'CLOSED');
  const goalOptions = [{ value: '', label: 'No goal' }, ...open.map((g) => ({ value: g.goalId, label: g.title }))];

  const create = useMutation({
    mutationFn: futureApi.createPlan,
    onSuccess: () => { setName(''); setReserves(''); setCommitments(''); setBuffer(''); setLines([blank()]); setError(null); onCreated(); },
    onError: (e) => setError(describeFutureError(e)),
  });

  function submit() {
    setError(null);
    if (!name.trim()) return setError('Give the plan a name');
    const optional = (raw: string, label: string) => (raw.trim() === '' ? { ok: true as const, value: undefined } : parseNonNegativeAmount(raw, label));
    const r = optional(reserves, 'Reserves'), c = optional(commitments, 'Commitments'), b = optional(buffer, 'Operating buffer');
    if (!r.ok) return setError(r.error);
    if (!c.ok) return setError(c.error);
    if (!b.ok) return setError(b.error);
    const out: PlanLineInput[] = [];
    for (const [i, l] of lines.entries()) {
      const label = l.label.trim() || open.find((g) => g.goalId === l.goalId)?.title || '';
      if (!label) return setError(`Line ${i + 1}: choose a goal or enter a label`);
      const v = l.type === 'PERCENT' ? parsePercent(l.value) : parseNonNegativeAmount(l.value, 'Amount');
      if (!v.ok) return setError(`Line ${i + 1}: ${v.error}`);
      out.push({ goalId: l.goalId || undefined, label, type: l.type, ...(l.type === 'PERCENT' ? { percent: v.value } : { fixedAmount: v.value }) });
    }
    create.mutate({ name: name.trim(), businessId: businessId || undefined, reserves: r.value, commitments: c.value, minOperatingBuffer: b.value, lines: out });
  }

  return (
    <Card style={s.stack}>
      <Text style={s.heading}>New allocation plan</Text>
      <Hint>A plan proposes how a hypothetical income could be divided. It does not debit a wallet, create a contribution or pay anyone.</Hint>
      <Field label="Plan name" value={name} onChangeText={setName} keyboard="default" maxLength={120} />
      {businesses.length > 0 ? (
        <View style={s.stack}>
          <Chips label="Plan for" options={[{ value: '', label: 'Me personally' }, ...businesses.map((b) => ({ value: b.id, label: `My business: ${b.name}` }))]}
            value={businessId} onChange={setBusinessId} />
          <Hint>Business plans can use your settled sales and declared business commitments. Business and personal plans stay separate.</Hint>
        </View>
      ) : null}
      <Field label="Reserves you plan to keep (optional)" value={reserves} onChangeText={setReserves} />
      <Field label="Declared commitments (optional)" value={commitments} onChangeText={setCommitments} />
      <Field label="Minimum operating buffer (optional)" value={buffer} onChangeText={setBuffer} />
      <Hint>Reserves and commitments are planning inputs. They do not prove money is set aside, and PULA cannot control how real money is spent.</Hint>
      {lines.map((l, i) => (
        <View key={i} style={s.stack}>
          <Text style={s.strong}>Line {i + 1}</Text>
          <Chips label="Goal" options={goalOptions} value={l.goalId} onChange={(v) => setLine(i, { goalId: v })} />
          <Field label="Label" value={l.label} onChangeText={(v) => setLine(i, { label: v })} keyboard="default" maxLength={120} />
          <Chips label="Type" options={TYPES} value={l.type} onChange={(v) => setLine(i, { type: v as LineType, value: '' })} />
          <Field label={l.type === 'PERCENT' ? 'Percent' : 'Amount'} value={l.value} onChangeText={(v) => setLine(i, { value: v })} />
          {lines.length > 1 ? <Button label="Remove line" variant="ghost" onPress={() => setLines((ls) => ls.filter((_, j) => j !== i))} /> : null}
        </View>
      ))}
      <ErrorText>{hint}</ErrorText>
      <Button label="Add line" variant="ghost" disabled={lines.length >= 20} onPress={() => setLines((ls) => [...ls, blank()])} />
      <Button label="Save plan" loading={create.isPending} onPress={submit} />
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

function PlanCard({ plan, currency, onChanged }: { plan: FuturePlan; currency: string; onChanged: () => void }) {
  const [income, setIncome] = useState('');
  const [source, setSource] = useState<IncomeSourceKey>('USER_ENTERED');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [preview, setPreview] = useState<IncomePreview | null>(null);
  const [result, setResult] = useState<FutureCalculation | null>(null);
  const [history, setHistory] = useState<FutureCalculation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Same key while the outcome is unknown (retry replays); a new key as soon as the input changes or a definitive answer arrives.
  const [key, setKey] = useState(newCalcKey());

  const calc = useMutation({
    mutationFn: (body: Omit<Parameters<typeof futureApi.calculate>[1], 'idempotencyKey'>) =>
      futureApi.calculate(plan.id, { idempotencyKey: key, ...body }),
    onSuccess: (r) => { setResult(r); setError(null); setKey(newCalcKey()); },
    onError: (e) => setError(describeFutureError(e)),
  });
  const status = useMutation({
    mutationFn: (st: 'ACTIVE' | 'PAUSED' | 'ARCHIVED') => futureApi.setPlanStatus(plan.id, st),
    onSuccess: () => { setError(null); onChanged(); },
    onError: (e) => setError(describeFutureError(e)),
  });
  const loadHistory = useMutation({
    mutationFn: () => futureApi.history(plan.id),
    onSuccess: (p) => setHistory(p.content),
    onError: (e) => setError(describeFutureError(e)),
  });

  const sources = INCOME_SOURCES.filter((x) => !x.needsBusiness || plan.businessId);
  const previewMut = useMutation({
    mutationFn: () => futureApi.settlementIncome(plan.businessId as string, from, to),
    onSuccess: (p) => { setPreview(p); setError(null); },
    onError: (e) => setError(describeFutureError(e)),
  });
  const periodChanged = () => { setPreview(null); setKey(newCalcKey()); };

  function showPreview() {
    const bad = validateDateRange(from, to);
    if (bad) return setError(bad);
    setError(null);
    previewMut.mutate();
  }
  function run() {
    setError(null);
    if (source === 'USER_ENTERED') {
      const a = parseNonNegativeAmount(income, 'Income');
      if (!a.ok) return setError(a.error);
      calc.mutate({ incomeSource: source, incomeAmount: a.value });
    } else {
      const bad = validateDateRange(from, to);
      if (bad) return setError(bad);
      calc.mutate({ incomeSource: source, from, to });
    }
  }
  const canCalc = plan.status === 'DRAFT' || plan.status === 'ACTIVE';
  return (
    <Card style={s.stack}>
      <Text style={s.strong}>{plan.name}</Text>
      <Text style={s.badge}>{planStatusLabel(plan.status)}</Text>
      {plan.lines.map((l) => (
        <Text key={l.id} style={s.body}>{l.label}: {l.type === 'PERCENT' ? `${l.percent}% of income` : formatMoney(l.fixedAmount ?? 0, currency)}</Text>
      ))}
      <View style={s.row}>
        {plan.status === 'DRAFT' ? <Button label="Mark as active rule" variant="secondary" disabled={status.isPending} onPress={() => status.mutate('ACTIVE')} /> : null}
        {plan.status === 'ACTIVE' ? <Button label="Pause" variant="secondary" disabled={status.isPending} onPress={() => status.mutate('PAUSED')} /> : null}
        {plan.status === 'PAUSED' ? <Button label="Resume" variant="secondary" disabled={status.isPending} onPress={() => status.mutate('ACTIVE')} /> : null}
        {plan.status !== 'ARCHIVED' ? <Button label="Archive" variant="ghost" disabled={status.isPending} onPress={() => status.mutate('ARCHIVED')} /> : null}
      </View>
      <Hint>An active rule is only a saved planning preference. Nothing runs on a schedule and no money moves.</Hint>
      {canCalc ? (
        <View style={s.stack}>
          {sources.length > 1 ? (
            <View style={s.stack}>
              <Chips label="Income basis" options={sources.map((x) => ({ value: x.value, label: x.label }))} value={source}
                onChange={(v) => { setSource(v as IncomeSourceKey); periodChanged(); }} />
              <Hint>{incomeTrustLabel(source)}</Hint>
            </View>
          ) : null}
          {source === 'USER_ENTERED' ? (
            <Field label="Hypothetical income to plan with" value={income} onChangeText={(v) => { setIncome(v); setKey(newCalcKey()); }} />
          ) : (
            <View style={s.stack}>
              <Field label="From (YYYY-MM-DD)" value={from} onChangeText={(v) => { setFrom(v); periodChanged(); }} keyboard="default" maxLength={10} />
              <Field label="To (YYYY-MM-DD)" value={to} onChangeText={(v) => { setTo(v); periodChanged(); }} keyboard="default" maxLength={10} />
              {source === 'MERCHANT_SIMULATED_SETTLEMENTS'
                ? <Button label="Preview settled income" variant="ghost" loading={previewMut.isPending} onPress={showPreview} /> : null}
            </View>
          )}
          {preview ? <PreviewCard p={preview} currency={currency} /> : null}
          <Button label="Calculate" loading={calc.isPending} onPress={run} />
        </View>
      ) : null}
      {plan.businessId ? <ItemsEditor plan={plan} currency={currency} onChanged={onChanged} /> : null}
      {result ? <ResultCard r={result} currency={currency} /> : null}
      <Button label="Show calculation history" variant="ghost" loading={loadHistory.isPending} onPress={() => loadHistory.mutate()} />
      {history ? (history.length === 0 ? <Hint>No saved calculations yet.</Hint> : history.map((h) => (
        <Text key={h.id ?? h.incomeAsOf} style={s.body}>{h.incomeAsOf}: income basis {formatMoney(h.incomeBasis, currency)}, proposed {formatMoney(h.totalAllocated, currency)} (simulated)</Text>
      ))) : null}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

function ResultCard({ r, currency }: { r: FutureCalculation; currency: string }) {
  return (
    <Card sunken style={s.stack}>
      <Text style={s.badge}>{r.persisted ? 'Simulated allocation (saved)' : 'Not saved — invalid scenario'}</Text>
      <Text style={s.body}>Income basis {formatMoney(r.incomeBasis, currency)} · available after reserves and commitments {formatMoney(r.allocatable, currency)}</Text>
      {r.lines.map((l, i) => <Text key={i} style={s.body}>{l.label}: {formatMoney(l.amount, currency)}</Text>)}
      <Text style={s.strong}>Remaining unallocated {formatMoney(r.remaining, currency)}</Text>
      {r.warnings.map((w) => <ErrorText key={w}>{w}</ErrorText>)}
      <Text style={s.badge}>{incomeTrustLabel(r.incomeSource)}</Text>
      <Hint>{r.incomeSourceNote}</Hint>
      {r.incomeNotes.map((n) => <Hint key={n}>{n}</Hint>)}
      {(r.reserves > 0 || r.commitments > 0) ? (
        <Hint>Declared reserves {formatMoney(r.reserves, currency)} and commitments {formatMoney(r.commitments, currency)} were set aside in this planning view only.</Hint>
      ) : null}
      <Hint>{r.notice}</Hint>
    </Card>
  );
}

function PreviewCard({ p, currency }: { p: IncomePreview; currency: string }) {
  return (
    <Card sunken style={s.stack}>
      <Text style={s.strong}>Settled in PULA (simulated): {formatMoney(p.basis, currency)}</Text>
      <Text style={s.body}>
        From {p.paidCount} paid settlement(s). Sales {formatMoney(p.gross, currency)}, refunds {formatMoney(p.refunded, currency)}, commission, fees and adjustments {formatMoney(p.feesAndCommission, currency)}.
      </Text>
      {p.pendingCount > 0 ? <Text style={s.body}>Not included: {p.pendingCount} pending settlement(s) worth {formatMoney(p.pendingExcluded, currency)}.</Text> : null}
      {p.notes.map((n) => <Hint key={n}>{n}</Hint>)}
    </Card>
  );
}

function ItemsEditor({ plan, currency, onChanged }: { plan: FuturePlan; currency: string; onChanged: () => void }) {
  const [kind, setKind] = useState(ITEM_KINDS[0].value);
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const locked = plan.status === 'ARCHIVED';
  const add = useMutation({
    mutationFn: (a: string) => futureApi.addItem(plan.id, { kind, label: label.trim(), amount: a }),
    onSuccess: () => { setLabel(''); setAmount(''); setError(null); onChanged(); },
    onError: (e) => setError(describeFutureError(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => futureApi.removeItem(plan.id, id),
    onSuccess: () => { setError(null); onChanged(); },
    onError: (e) => setError(describeFutureError(e)),
  });
  function submit() {
    setError(null);
    const a = parseNonNegativeAmount(amount, 'Amount');
    if (!a.ok) return setError(a.error);
    if (!label.trim()) return setError('Give the item a label');
    add.mutate(a.value);
  }
  return (
    <Card sunken style={s.stack}>
      <Text style={s.strong}>Business reserves and commitments</Text>
      <Hint>Planning inputs only. They do not reserve or hold money, and PULA cannot control how your real money is spent. Payroll and tax figures are your own declarations.</Hint>
      {plan.items.map((i) => (
        <View key={i.id} style={s.stack}>
          <Text style={s.body}>{itemKindLabel(i.kind)}: {i.label} — {formatMoney(i.amount, currency)} ({i.treatedAs === 'RESERVE' ? 'reserve' : 'commitment'})</Text>
          {!locked ? <Button label="Remove" variant="ghost" disabled={remove.isPending} onPress={() => remove.mutate(i.id)} /> : null}
        </View>
      ))}
      <Text style={s.body}>Total reserves {formatMoney(plan.effectiveReserves, currency)} · Total commitments {formatMoney(plan.effectiveCommitments, currency)}</Text>
      {!locked ? (
        <View style={s.stack}>
          <Chips label="Type" options={ITEM_KINDS.map((k) => ({ value: k.value, label: k.label }))} value={kind} onChange={setKind} />
          <Field label="Label" value={label} onChangeText={setLabel} keyboard="default" maxLength={120} />
          <Field label="Amount" value={amount} onChangeText={setAmount} />
          <Button label="Add" variant="secondary" loading={add.isPending} onPress={submit} />
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
