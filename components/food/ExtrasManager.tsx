import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { foodApi } from '../../services/foodApi';
import { Card } from '../Card';
import { Button } from '../Button';
import { formatMoney } from '../MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../States';

/** Sides and extras, e.g. "Extras: Egg +R8, Atchar +R5". Attach a group to a dish from the dish's editor. */
export function ExtrasManager() {
  const queryClient = useQueryClient();
  const groups = useQuery({ queryKey: ['food-groups'], queryFn: foodApi.modifierGroups });
  const [name, setName] = useState('');
  const [min, setMin] = useState('0');
  const [max, setMax] = useState('1');
  const [draft, setDraft] = useState<Record<string, { name: string; price: string }>>({});
  const [error, setError] = useState<string | null>(null);

  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setError(null); queryClient.invalidateQueries({ queryKey: ['food-groups'] }); },
    onError: (e) => setError(e instanceof ApiError || e instanceof NetworkError ? e.message : "That didn't work"),
  });

  if (groups.isLoading) return <LoadingState label="Loading extras…" />;
  if (groups.isError || !groups.data) return <ErrorState message="We couldn't load your extras." onRetry={groups.refetch} error={groups.error} />;

  return (
    <View style={{ gap: spacing[4] }}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Card style={{ gap: spacing[2] }}>
        <Text style={styles.heading}>New group of sides or extras</Text>
        <TextInput accessibilityLabel="Extras, Sides, Sauce" style={styles.input} value={name} onChangeText={setName} placeholder="Extras, Sides, Sauce…" placeholderTextColor={colors.muted2} />
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 4 }}><Text style={styles.label}>Customer must pick at least</Text>
            <TextInput accessibilityLabel="Minimum choices" style={styles.input} value={min} onChangeText={setMin} keyboardType="numeric" /></View>
          <View style={{ flex: 1, gap: 4 }}><Text style={styles.label}>and at most</Text>
            <TextInput accessibilityLabel="Maximum choices" style={styles.input} value={max} onChangeText={setMax} keyboardType="numeric" /></View>
        </View>
        <Button label="Create group" disabled={!name.trim()} onPress={() => { run.mutate(() => foodApi.createGroup({ name: name.trim(), minSelect: Number(min) || 0, maxSelect: Math.max(1, Number(max) || 1) })); setName(''); }} />
      </Card>

      {groups.data.length === 0 ? <EmptyState title="No extras yet" description="Create a group, add choices to it, then attach it to a dish." /> : null}
      {groups.data.map((g) => {
        const dr = draft[g.id] ?? { name: '', price: '' };
        return (
          <Card key={g.id} style={{ gap: spacing[2] }}>
            <Text style={styles.name}>{g.name}</Text>
            <Text style={styles.muted}>{g.required ? 'Required' : 'Optional'} · pick {g.minSelect}–{g.maxSelect}</Text>
            {g.modifiers.map((m) => (
              <View key={m.id} style={styles.rowBetween}>
                <Text style={[styles.fact, !m.available && { opacity: 0.5 }]}>{m.name} {m.priceDelta > 0 ? `+${formatMoney(m.priceDelta, 'ZAR')}` : '(free)'}</Text>
                <Button label={m.available ? 'Unavailable' : 'Available'} variant="ghost" onPress={() => run.mutate(() => foodApi.updateModifier(m.id, { available: !m.available }))} />
              </View>
            ))}
            <TextInput accessibilityLabel="Choice name" style={styles.input} value={dr.name} onChangeText={(v: string) => setDraft({ ...draft, [g.id]: { ...dr, name: v } })} placeholder="Choice, e.g. Egg" placeholderTextColor={colors.muted2} />
            <TextInput accessibilityLabel="Extra price (R), blank if free" style={styles.input} value={dr.price} onChangeText={(v: string) => setDraft({ ...draft, [g.id]: { ...dr, price: v } })} placeholder="Extra price (R), blank if free" placeholderTextColor={colors.muted2} keyboardType="numeric" />
            <Button label="Add choice" variant="secondary" disabled={!dr.name.trim()}
              onPress={() => { run.mutate(() => foodApi.addModifier(g.id, { name: dr.name.trim(), priceDelta: dr.price ? Number(dr.price) : 0 })); setDraft({ ...draft, [g.id]: { name: '', price: '' } }); }} />
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  name: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.muted },
  fact: { fontSize: fontSize.sm, color: colors.ink, flex: 1 },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing[3], paddingVertical: spacing[2], fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
  row: { flexDirection: 'row', gap: spacing[3] },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[2] },
});
