import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { FULFILMENT_OPTION_LABELS } from '../../lib/marketLabels';
import { foodApi } from '../../services/foodApi';
import { Badge, Card } from '../Card';
import { Button } from '../Button';
import { EmptyState, ErrorState, LoadingState } from '../States';

const errText = (e: unknown, f: string) => (e instanceof ApiError || e instanceof NetworkError ? e.message : f);

/** Pause orders and set how long you have to answer a new order. */
export function SettingsPanel() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['food-settings'], queryFn: foodApi.settings });
  const [minutes, setMinutes] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (q.data?.acceptTimeoutMinutes) setMinutes(String(q.data.acceptTimeoutMinutes)); }, [q.data]);

  const save = useMutation({
    mutationFn: (body: { temporarilyClosed?: boolean; acceptTimeoutMinutes?: number }) => foodApi.updateSettings(body),
    onSuccess: () => { setError(null); queryClient.invalidateQueries({ queryKey: ['food-settings'] }); },
    onError: (e) => setError(errText(e, 'Could not save')),
  });

  if (q.isLoading) return <LoadingState label="Loading settings…" />;
  if (q.isError || !q.data) return <ErrorState message="We couldn't load your settings." onRetry={q.refetch} error={q.error} />;
  const s = q.data;
  return (
    <View style={{ gap: spacing[4] }}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Card style={{ gap: spacing[2] }}>
        <Text style={styles.heading}>Taking orders</Text>
        <Text style={styles.muted}>{s.temporarilyClosed ? "You're paused. Customers can see your menu but can't order." : "You're open. Pause when you're busy or out of stock."}</Text>
        <Button label={s.temporarilyClosed ? 'Start taking orders' : 'Pause orders'} variant={s.temporarilyClosed ? 'primary' : 'secondary'}
          onPress={() => save.mutate({ temporarilyClosed: !s.temporarilyClosed })} loading={save.isPending} />
      </Card>
      <Card style={{ gap: spacing[2] }}>
        <Text style={styles.heading}>How long you have to answer</Text>
        <Text style={styles.muted}>After a customer pays you must accept or reject within this time, or the order is cancelled and refunded. Currently {s.effectiveAcceptTimeoutMinutes} minutes (up to {s.maxAcceptTimeoutMinutes}).</Text>
        <TextInput style={styles.input} value={minutes} onChangeText={setMinutes} keyboardType="numeric" accessibilityLabel="Minutes to answer an order" />
        <Button label="Save" disabled={!minutes} onPress={() => save.mutate({ acceptTimeoutMinutes: Number(minutes) })} loading={save.isPending} />
      </Card>
    </View>
  );
}

/**
 * Optional. A single-location kitchen needs no branches. Add them for a chain or a second location.
 * Map coordinates are optional and only ever set by you (never guessed); they let customers search by distance.
 */
export function BranchesPanel() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ['food-branches'], queryFn: foodApi.branches });
  const [f, setF] = useState({ name: '', address: '', area: '', fee: '', min: '', prep: '', delivery: false });
  const [error, setError] = useState<string | null>(null);

  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setError(null); queryClient.invalidateQueries({ queryKey: ['food-branches'] }); },
    onError: (e) => setError(errText(e, "That didn't work")),
  });

  if (q.isLoading) return <LoadingState label="Loading branches…" />;
  if (q.isError || !q.data) return <ErrorState message="We couldn't load your branches." onRetry={q.refetch} error={q.error} />;
  const input = (label: string, key: 'name' | 'address' | 'area' | 'fee' | 'min' | 'prep', numeric = false) => (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} value={f[key]} onChangeText={(v: string) => setF({ ...f, [key]: v })} keyboardType={numeric ? 'numeric' : 'default'} placeholderTextColor={colors.muted2} />
    </View>
  );

  return (
    <View style={{ gap: spacing[4] }}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Card style={{ gap: spacing[2] }}>
        <Text style={styles.heading}>Add a branch</Text>
        {input('Branch name', 'name')}
        {input('Address', 'address')}
        {input('Suburb / township', 'area')}
        {input('Delivery fee (R)', 'fee', true)}
        {input('Minimum order (R)', 'min', true)}
        {input('Prep time (min)', 'prep', true)}
        <Button label={f.delivery ? '☑ PULA Ride delivery' : '☐ PULA Ride delivery'} variant="ghost" onPress={() => setF({ ...f, delivery: !f.delivery })} />
        <Button label="Add branch" disabled={!f.name.trim()} onPress={() => {
          run.mutate(() => foodApi.createBranch({
            name: f.name.trim(), address: f.address.trim() || null, area: f.area.trim() || null,
            deliveryFee: f.fee ? Number(f.fee) : null, minimumOrderAmount: f.min ? Number(f.min) : null,
            prepTimeMinutes: f.prep ? Number(f.prep) : null,
            fulfilmentOptions: ['CUSTOMER_PICKUP', ...(f.delivery ? ['MOMORIDE_DELIVERY'] : [])],
          }));
          setF({ name: '', address: '', area: '', fee: '', min: '', prep: '', delivery: false });
        }} />
        <Text style={styles.muted}>To add a map location for distance search, use the web app for now.</Text>
      </Card>

      {q.data.length === 0 ? <EmptyState title="No branches" description="That's fine for a single location. Your business details are used." /> : null}
      {q.data.map((b) => (
        <Card key={b.id} style={{ gap: spacing[2] }}>
          <View style={styles.rowBetween}>
            <Text style={styles.name}>{b.name}</Text>
            <View style={styles.row}>
              {!b.active ? <Badge label="Inactive" fg={colors.dangerStrong} bg={colors.dangerSoft} /> : null}
              {b.temporarilyClosed ? <Badge label="Paused" fg={colors.warning} bg={colors.warningSoft} /> : null}
            </View>
          </View>
          <Text style={styles.muted}>{[b.address, b.area].filter(Boolean).join(' · ')}{b.latitude != null && b.longitude != null ? ' · location set' : ' · no map location'}</Text>
          <Text style={styles.muted}>{b.fulfilmentOptions.map((o) => FULFILMENT_OPTION_LABELS[o] ?? o).join(' · ') || 'Uses the business defaults'}</Text>
          <Button label={b.temporarilyClosed ? 'Resume orders' : 'Pause this branch'} variant="secondary" onPress={() => run.mutate(() => foodApi.updateBranch(b.id, { temporarilyClosed: !b.temporarilyClosed }))} />
          <Button label={b.active ? 'Deactivate' : 'Activate'} variant="ghost" onPress={() => run.mutate(() => foodApi.updateBranch(b.id, { active: !b.active }))} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  name: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink, flex: 1 },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.muted },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing[3], paddingVertical: spacing[2], fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
  row: { flexDirection: 'row', gap: spacing[2] },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[2] },
});
