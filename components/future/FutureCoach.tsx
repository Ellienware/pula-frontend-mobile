import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from '../Button';
import { Card } from '../Card';
import { futureApi, type CoachAnswer } from '../../services/futureApi';
import { COACH_STARTERS, coachSourceLabel, describeFutureError } from '../../lib/futureLogic';
import { Chips, ErrorText, Field, futureStyles as s, Hint } from './ui';

interface Turn { q: string; a: CoachAnswer }

/** The coach explains figures PULA already calculated. It cannot move money, recommend products or predict returns. */
export function FutureCoach() {
  const plans = useQuery({ queryKey: ['future-plans'], queryFn: futureApi.plans, staleTime: 0, gcTime: 0 });
  const [planId, setPlanId] = useState('');
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState<string | null>(null);

  const ask = useMutation({
    mutationFn: async (q: string) => {
      let calculationId: string | undefined;
      if (planId) calculationId = (await futureApi.history(planId)).content[0]?.id ?? undefined;
      return { q, a: await futureApi.coach(q, calculationId) };
    },
    onSuccess: (t) => { setTurns((x) => [t, ...x]); setQuestion(''); setError(null); },
    onError: (e) => setError(describeFutureError(e)),
  });
  function submit(q: string) {
    if (!q.trim()) return setError('Type a question first');
    setError(null);
    ask.mutate(q.trim());
  }

  const planOptions = [{ value: '', label: 'No plan' }, ...(plans.data?.content ?? []).map((p) => ({ value: p.id, label: p.name }))];
  return (
    <View style={s.stack}>
      <Card style={s.stack}>
        <Text style={s.heading}>Ask the PULA Future coach</Text>
        <Hint>The coach explains your planning figures and financial ideas in plain language. It cannot move money, buy anything, recommend a product or predict returns. Do not type PINs, codes or account numbers.</Hint>
        {planOptions.length > 1 ? (
          <View style={s.stack}>
            <Chips label="Explain my latest calculation for (optional)" options={planOptions} value={planId} onChange={setPlanId} />
            <Hint>Only your planning figures (amounts and warnings) are used. Names and personal details are never sent.</Hint>
          </View>
        ) : null}
        <Field label="Your question" value={question} onChangeText={setQuestion} keyboard="default" maxLength={500} />
        <Button label="Ask" loading={ask.isPending} onPress={() => submit(question)} />
        {COACH_STARTERS.map((q) => <Button key={q} label={q} variant="ghost" disabled={ask.isPending} onPress={() => submit(q)} />)}
        <ErrorText>{error}</ErrorText>
      </Card>
      {turns.map((t, i) => (
        <Card key={i} style={s.stack}>
          <Text style={s.strong}>{t.q}</Text>
          <Text style={s.body}>{t.a.answer}</Text>
          <Text style={s.badge}>{coachSourceLabel(t.a.source)}</Text>
        </Card>
      ))}
    </View>
  );
}
