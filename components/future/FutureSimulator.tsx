import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '../Button';
import { Card } from '../Card';
import { formatMoney } from '../MoneyDisplay';
import { futureApi, type SimulateInput, type Simulation } from '../../services/futureApi';
import { describeFutureError, parseNonNegativeAmount, parseSignedPercent } from '../../lib/futureLogic';
import { ErrorText, Field, futureStyles as s, Hint } from './ui';

export function FutureSimulator({ currency }: { currency: string }) {
  const qc = useQueryClient();
  const [start, setStart] = useState('0');
  const [monthly, setMonthly] = useState('500');
  const [years, setYears] = useState('10');
  const [ret, setRet] = useState('8');
  const [infl, setInfl] = useState('5');
  const [fee, setFee] = useState('0');
  const [growth, setGrowth] = useState('0');
  const [sim, setSim] = useState<Simulation | null>(null);
  const [last, setLast] = useState<SimulateInput | null>(null);
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const saved = useQuery({ queryKey: ['future-scenarios'], queryFn: futureApi.scenarios, staleTime: 0, gcTime: 0 });
  const run = useMutation({
    mutationFn: (i: SimulateInput) => futureApi.simulate(i),
    onSuccess: (r, i) => { setSim(r); setLast(i); setError(null); },
    onError: (e) => setError(describeFutureError(e)),
  });
  const save = useMutation({
    mutationFn: () => futureApi.saveScenario(label.trim(), last as SimulateInput),
    onSuccess: () => { setLabel(''); setError(null); qc.invalidateQueries({ queryKey: ['future-scenarios'] }); },
    onError: (e) => setError(describeFutureError(e)),
  });

  function submit() {
    setError(null);
    const a = parseNonNegativeAmount(start, 'Starting amount'), m = parseNonNegativeAmount(monthly, 'Monthly contribution');
    const r = parseSignedPercent(ret, -50, 50, 'Return'), i = parseSignedPercent(infl, 0, 50, 'Inflation');
    const f = parseSignedPercent(fee, 0, 10, 'Fee'), g = parseSignedPercent(growth, 0, 30, 'Contribution growth');
    if (!a.ok) return setError(a.error);
    if (!m.ok) return setError(m.error);
    if (!r.ok) return setError(r.error);
    if (!i.ok) return setError(i.error);
    if (!f.ok) return setError(f.error);
    if (!g.ok) return setError(g.error);
    const y = Number(years);
    if (!Number.isInteger(y) || y < 1 || y > 60) return setError('Years must be a whole number between 1 and 60');
    run.mutate({ startingAmount: a.value, monthlyContribution: m.value, years: y, annualReturnPct: r.value, annualInflationPct: i.value, annualFeePct: f.value, contributionGrowthPct: g.value });
  }

  return (
    <View style={s.stack}>
      <Card style={s.stack}>
        <Text style={s.heading}>Savings and investment simulator</Text>
        <Hint>Investment projection — not an actual investment. Returns fluctuate and may be negative. Nothing here is guaranteed or recorded as a transaction.</Hint>
        <Field label="Starting amount" value={start} onChangeText={setStart} />
        <Field label="Monthly contribution" value={monthly} onChangeText={setMonthly} />
        <Field label="Years (1–60)" value={years} onChangeText={setYears} keyboard="number-pad" />
        <Field label="Illustrative yearly return %" value={ret} onChangeText={setRet} hint="An assumption, not a forecast" />
        <Field label="Illustrative yearly inflation %" value={infl} onChangeText={setInfl} />
        <Field label="Yearly fee %" value={fee} onChangeText={setFee} />
        <Field label="Yearly increase in monthly amount %" value={growth} onChangeText={setGrowth} />
        <Button label="Show illustration" loading={run.isPending} onPress={submit} />
        <ErrorText>{error}</ErrorText>
      </Card>

      {sim ? (
        <View style={s.stack} accessibilityLiveRegion="polite">
          {sim.scenarios.map((sc) => (
            <Card key={sc.name} style={s.stack}>
              <Text style={s.strong}>{sc.name}</Text>
              <Hint>{sc.annualReturnPct}% return, {sc.netAnnualRatePct}% after fees</Hint>
              <Text style={s.body}>You contribute {formatMoney(sc.totalContributions, currency)}</Text>
              <Text style={s.body}>Illustrative growth {formatMoney(sc.growth, currency)}</Text>
              <Text style={s.strong}>Could be worth {formatMoney(sc.futureValue, currency)}</Text>
              <Text style={s.body}>About {formatMoney(sc.futureValueAfterInflation, currency)} in today's buying power</Text>
            </Card>
          ))}
          {sim.assumptions.map((a) => <Hint key={a}>{a}</Hint>)}
          <Hint>{sim.notice}</Hint>
          <Card style={s.stack}>
            <Field label="Save this illustration as" value={label} onChangeText={setLabel} keyboard="default" maxLength={120} />
            <Button label="Save" variant="secondary" disabled={!label.trim()} loading={save.isPending} onPress={() => save.mutate()} />
          </Card>
        </View>
      ) : null}

      {saved.isError ? <ErrorText>{describeFutureError(saved.error)}</ErrorText> : null}
      {!saved.isError && saved.data && saved.data.content.length > 0 ? (
        <Card style={s.stack}>
          <Text style={s.heading}>Saved illustrations</Text>
          {saved.data.content.map((x) => (
            <Text key={x.id} style={s.body}>{x.label}: {formatMoney(x.futureValue, currency)} (hypothetical, from {formatMoney(x.totalContributions, currency)} contributed)</Text>
          ))}
          <Hint>Saved illustrations are not accounts and are not part of your wallet or savings.</Hint>
        </Card>
      ) : null}
    </View>
  );
}
