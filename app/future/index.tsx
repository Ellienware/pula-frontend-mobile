import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { FutureAllocation } from '../../components/future/FutureAllocation';
import { FutureCoach } from '../../components/future/FutureCoach';
import { FutureGoals } from '../../components/future/FutureGoals';
import { FutureLearn } from '../../components/future/FutureLearn';
import { FutureOverview } from '../../components/future/FutureOverview';
import { FuturePlan } from '../../components/future/FuturePlan';
import { Button } from '../../components/Button';
import { FutureSimulator } from '../../components/future/FutureSimulator';
import { FutureStokvels } from '../../components/future/FutureStokvels';
import { Chips, ErrorText, FutureNotice, futureStyles as s, Hint } from '../../components/future/ui';
import { LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { FALLBACK_CURRENCY } from '../../lib/config';
import { describeFutureError } from '../../lib/futureLogic';
import { futureApi } from '../../services/futureApi';

const TABS = [
  { value: 'overview', label: 'Overview' }, { value: 'goals', label: 'Goals' }, { value: 'plan', label: 'Plan' }, { value: 'allocation', label: 'Smart Allocation' },
  { value: 'stokvels', label: 'Stokvels' }, { value: 'simulator', label: 'Simulator' }, { value: 'coach', label: 'Coach' },
  { value: 'learn', label: 'Learn' },
];
const KEY = ['future-dashboard'];

/**
 * PULA Future — planning, simulation and education. Never moves money; every figure is computed by the backend.
 * The dashboard is always re-read (staleTime/gcTime 0) and an error hides any previous data, so recorded progress is
 * never shown from a cache as if it were current.
 */
export default function FutureScreen() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('overview');
  const dash = useQuery({ queryKey: KEY, queryFn: futureApi.dashboard, staleTime: 0, gcTime: 0, refetchOnMount: 'always' });
  const currency = FALLBACK_CURRENCY;
  const needsDash = tab === 'overview' || tab === 'goals' || tab === 'allocation';

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'PULA Future', headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={styles.subtitle}>Set goals, plan how income could be divided, and learn — without moving any money.</Text>
      <FutureNotice />
      <Chips options={TABS} value={tab} onChange={setTab} />

      {needsDash && dash.isPending ? <LoadingState /> : null}
      {needsDash && dash.isError ? <ErrorText>{describeFutureError(dash.error)}</ErrorText> : null}
      {needsDash && dash.isError ? <Button label="Try again" variant="secondary" onPress={() => void dash.refetch()} /> : null}

      {tab === 'overview' && !dash.isError && dash.data ? <FutureOverview data={dash.data} currency={currency} goTo={setTab} /> : null}
      {tab === 'goals' && !dash.isError && dash.data ? <FutureGoals goals={dash.data.goals} currency={currency} onChanged={() => qc.invalidateQueries({ queryKey: KEY })} /> : null}
      {tab === 'plan' ? <FuturePlan currency={currency} goTo={setTab} /> : null}
      {tab === 'allocation' && !dash.isError && dash.data ? <FutureAllocation goals={dash.data.goals} currency={currency} /> : null}
      {tab === 'stokvels' ? <FutureStokvels currency={currency} /> : null}
      {tab === 'coach' ? <FutureCoach /> : null}
      {tab === 'simulator' ? <FutureSimulator currency={currency} /> : null}
      {tab === 'learn' ? <FutureLearn /> : null}
      {needsDash && dash.data && !dash.isError ? <Hint>Updated {new Date(dash.dataUpdatedAt).toLocaleTimeString()}. Reopen this screen to refresh.</Hint> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  subtitle: { fontSize: fontSize.sm, color: colors.muted },
});
