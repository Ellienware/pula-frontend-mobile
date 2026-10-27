import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from '../Card';
import { LoadingState } from '../States';
import { futureApi, type LessonDetail } from '../../services/futureApi';
import { describeFutureError } from '../../lib/futureLogic';
import { ErrorText, futureStyles as s, Hint } from './ui';

export function FutureLearn() {
  const index = useQuery({ queryKey: ['future-education'], queryFn: futureApi.education, staleTime: 5 * 60_000 });
  const [open, setOpen] = useState<LessonDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useMutation({
    mutationFn: (id: string) => futureApi.lesson(id),
    onSuccess: (d) => { setOpen(d); setError(null); },
    onError: (e) => setError(describeFutureError(e)),
  });

  if (index.isPending) return <LoadingState />;
  if (index.isError || !index.data) return <ErrorText>{describeFutureError(index.error)}</ErrorText>;

  if (open) {
    const l = open.lesson;
    return (
      <Card style={s.stack}>
        <Text style={s.strong} onPress={() => setOpen(null)} accessibilityRole="button">← All lessons</Text>
        <Text style={s.heading}>{l.title}</Text>
        {l.body.map((p, i) => <Text key={i} style={s.body}>{p}</Text>)}
        <Card sunken><Text style={s.body}><Text style={s.strong}>Try it: </Text>{l.tryIt}</Text></Card>
        <Hint>{open.disclaimer}</Hint>
      </Card>
    );
  }
  return (
    <View style={s.stack}>
      <Hint>{index.data.disclaimer}</Hint>
      {index.data.lessons.map((l) => (
        <Pressable key={l.id} onPress={() => load.mutate(l.id)} accessibilityRole="button" accessibilityLabel={`${l.title}. ${l.summary}`}>
          <Card style={s.stack}>
            <Text style={s.strong}>{l.title}</Text>
            <Text style={s.badge}>{l.level.toLowerCase()}</Text>
            <Text style={s.body}>{l.summary}</Text>
          </Card>
        </Pressable>
      ))}
      <ErrorText>{error}</ErrorText>
      <Card style={s.stack}>
        <Text style={s.heading}>Glossary</Text>
        {index.data.glossary.map((t) => <Text key={t.term} style={s.body}><Text style={s.strong}>{t.term}: </Text>{t.meaning}</Text>)}
      </Card>
    </View>
  );
}
