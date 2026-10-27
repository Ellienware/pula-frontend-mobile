import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { Card } from '../Card';
import { futureApi } from '../../services/futureApi';
import { describeFutureError, reminderLabel } from '../../lib/futureLogic';
import { ErrorText, futureStyles as s, Hint } from './ui';

/** Opt-in. Everything is off until the user turns it on, and reminders are in-app notifications only. */
export function FutureReminders() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['future-reminders'], queryFn: futureApi.reminders, staleTime: 0, gcTime: 0 });
  const [error, setError] = useState<string | null>(null);
  const toggle = useMutation({
    mutationFn: (v: { kind: string; enabled: boolean }) => futureApi.setReminder(v.kind, v.enabled),
    onSuccess: () => { setError(null); qc.invalidateQueries({ queryKey: ['future-reminders'] }); },
    onError: (e) => setError(describeFutureError(e)),
  });
  if (q.isError) return <ErrorText>{describeFutureError(q.error)}</ErrorText>;
  if (!q.data) return null;
  return (
    <Card style={s.stack}>
      <Text style={s.heading}>Reminders</Text>
      {q.data.settings.map((r) => (
        <View key={r.kind} style={s.row}>
          <Switch value={r.enabled} disabled={toggle.isPending} accessibilityLabel={reminderLabel(r.kind)}
            onValueChange={(enabled: boolean) => toggle.mutate({ kind: r.kind, enabled })} />
          <Text style={s.body}><Text style={s.strong}>{reminderLabel(r.kind)}</Text> — {r.description}</Text>
        </View>
      ))}
      {q.data.notes.map((n) => <Hint key={n}>{n}</Hint>)}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
