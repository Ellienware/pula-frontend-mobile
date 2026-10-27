import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { saveToBuyApi } from '../../services/saveToBuyApi';
import { setActiveSaveToBuy } from '../../services/saveToBuyContext';
import { useAuth } from '../../hooks/useAuth';
import {
  canCheckOut, STATUS_LABELS, VERTICAL_LABELS,
} from '../../types/saveToBuy';
import type { SaveToBuyInsights, SaveToBuyVertical, SaveToBuyView } from '../../types/saveToBuy';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';

const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
const SETUP: SaveToBuyVertical[] = ['RETAIL', 'FOOD', 'STOCK', 'SERVICE', 'TAXI', 'GENERAL'];

/** Where the buyer continues: the EXISTING marketplace area for each vertical. There are no Save-to-Buy shop screens. */
const ROUTE: Record<SaveToBuyVertical, string> = {
  RETAIL: '/(tabs)/market', FOOD: '/(tabs)/market', STOCK: '/market/stock', SERVICE: '/services', TAXI: '/(tabs)/ride', GENERAL: '/(tabs)/market',
};

/**
 * Save-to-Buy. Savings stay the user's: PULA does not hold them. A purchase plan only links a goal to a purchase that
 * is paid for at the normal checkout. Buttons follow role as a convenience; the backend re-checks every action.
 */
export default function SaveToBuyScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuth();
  const me = user?.id ?? '';
  const [notice, setNotice] = useState<string | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [vertical, setVertical] = useState<SaveToBuyVertical>('RETAIL');
  const [insights, setInsights] = useState<Record<string, SaveToBuyInsights>>({});

  const goals = useQuery({ queryKey: ['s2b-goals'], queryFn: () => saveToBuyApi.goals(true) });
  const plans = useQuery({
    queryKey: ['s2b-plans', goals.data?.map((g) => g.circleId).join(',')],
    enabled: !!goals.data,
    queryFn: async () => {
      const mine = await saveToBuyApi.mine();
      const circles = Array.from(new Set((goals.data ?? []).filter((g) => g.scope === 'STOKVEL').map((g) => g.circleId)));
      const group = (await Promise.all(circles.map((c) => saveToBuyApi.forCircle(c)))).flat();
      return [...mine, ...group] as SaveToBuyView[];
    },
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['s2b-goals'] });
    void qc.invalidateQueries({ queryKey: ['s2b-plans'] });
  };
  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setNotice(null); refresh(); },
    onError: (e) => setNotice(message(e)),
  });

  if (goals.isLoading) return <LoadingState />;
  if (goals.isError || !goals.data) return <ErrorState message={message(goals.error)} onRetry={() => goals.refetch()} />;

  function continueShopping(p: SaveToBuyView) {
    setActiveSaveToBuy({
      id: p.id, vertical: p.vertical, purpose: p.purpose, requestedAmount: p.requestedAmount, currency: p.currency,
    });
    router.push(ROUTE[p.vertical] as never);
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Save-to-Buy' }} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={goals.isRefetching} onRefresh={refresh} />}
      >
        <DemoPaymentNotice kind="contribution" />
        <Text style={styles.muted}>
          Your savings stay yours: PULA does not hold them. A purchase plan only links a goal to a purchase you pay for at
          the normal checkout.
        </Text>
        {notice && <Text style={styles.error}>{notice}</Text>}

        <Text style={styles.h}>Your goals</Text>
        {goals.data.length === 0 && <Text style={styles.muted}>No savings goals yet.</Text>}
        {goals.data.map((g) => (
          <Card key={g.goalId}>
            <Text style={styles.row}>
              {g.goalTitle} · {g.vertical ? VERTICAL_LABELS[g.vertical] : 'not set up for a purchase'} ·{' '}
              {g.scope === 'STOKVEL' ? `stokvel ${g.circleName}` : 'personal'}
            </Text>
            <Text style={styles.muted}>
              {g.percent}% · {formatMoney(g.saved, g.currency)} of {formatMoney(g.target, g.currency)}
              {g.goalReached ? ' · savings goal reached' : ` · ${formatMoney(g.remaining, g.currency)} to go`}
            </Text>
            {!g.vertical && g.canDesignate && (
              <>
                <View style={styles.chips}>
                  {(g.scope === 'STOKVEL' ? SETUP.slice(0, 4) : SETUP).map((v) => (
                    <Button key={v} label={VERTICAL_LABELS[v]} variant={vertical === v ? 'primary' : 'secondary'} onPress={() => setVertical(v)} />
                  ))}
                </View>
                <Button
                  label="Set up for a purchase"
                  loading={run.isPending}
                  onPress={() => run.mutate(() => saveToBuyApi.designate(g.goalId, vertical, g.goalTitle))}
                />
              </>
            )}
            {g.canCreateRequest && (
              <>
                <TextInput accessibilityLabel="Planned purchase amount"
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="Planned purchase amount"
                  value={amounts[g.goalId] ?? ''}
                  onChangeText={(t) => setAmounts({ ...amounts, [g.goalId]: t })}
                />
                <Button
                  label="Plan a purchase"
                  disabled={!(Number(amounts[g.goalId]) > 0)}
                  loading={run.isPending}
                  onPress={() => run.mutate(() => saveToBuyApi.create({
                    goalId: g.goalId, purpose: g.purpose ?? g.goalTitle, requestedAmount: Number(amounts[g.goalId]),
                    namedBuyerUserId: g.scope === 'STOKVEL' ? me : undefined, idempotencyKey: newKey(),
                  }))}
                />
              </>
            )}
          </Card>
        ))}

        <Text style={styles.h}>Purchase plans</Text>
        {plans.data?.length === 0 && <Text style={styles.muted}>No purchase plans yet.</Text>}
        {plans.data?.map((p) => (
          <Card key={p.id}>
            <Text style={styles.row}>{p.purpose} · {VERTICAL_LABELS[p.vertical]} · {STATUS_LABELS[p.status]}</Text>
            <Text style={styles.muted}>
              Goal target {formatMoney(p.goalTarget, p.currency)} · saved {formatMoney(p.saved, p.currency)} · planned{' '}
              {formatMoney(p.requestedAmount, p.currency)}
            </Text>
            {p.shortfall > 0 ? (
              <Text style={styles.muted}>
                Savings are {formatMoney(p.shortfall, p.currency)} short of this purchase. You can still check out; the
                difference is paid at checkout.
              </Text>
            ) : p.differenceFromTarget > 0 ? (
              <Text style={styles.muted}>
                Costs {formatMoney(p.differenceFromTarget, p.currency)} more than the goal target; paid at checkout.
              </Text>
            ) : null}
            {p.approval && (
              <Text style={styles.muted}>Approvals {p.approval.approvals}/{p.approval.required} · buyer {p.namedBuyerName}</Text>
            )}
            {p.orderId && <Text style={styles.muted}>Linked order: {p.orderId}</Text>}

            {p.status === 'DRAFT' && p.ownerId === me && p.scope === 'PERSONAL' && (
              <Button label={p.goalReached ? 'Confirm this purchase' : 'Reach your goal to confirm'} disabled={!p.goalReached}
                loading={run.isPending} onPress={() => run.mutate(() => saveToBuyApi.confirm(p.id))} />
            )}
            {p.status === 'DRAFT' && p.ownerId === me && p.scope === 'STOKVEL' && (
              <Button label={p.goalReached ? 'Submit for group approval' : 'Reach the group goal to submit'} disabled={!p.goalReached}
                loading={run.isPending} onPress={() => run.mutate(() => saveToBuyApi.submit(p.id))} />
            )}
            {p.status === 'PENDING_APPROVAL' && (
              <Text style={styles.muted}>Approve or reject in the stokvel's requests.</Text>
            )}
            {canCheckOut(p, me) && (
              <Button label={`Continue to ${VERTICAL_LABELS[p.vertical]} checkout`} onPress={() => continueShopping(p)} />
            )}
            {p.status === 'APPROVED' && (p.vertical === 'TAXI' || p.vertical === 'GENERAL') && p.namedBuyerId === me && (
              <Button label="Mark as done" variant="secondary" loading={run.isPending}
                onPress={() => run.mutate(() => saveToBuyApi.complete(p.id, 'Used in PULA'))} />
            )}
            {['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(p.status) && (
              <Button label="Cancel plan" variant="secondary" loading={run.isPending}
                onPress={() => run.mutate(() => saveToBuyApi.cancel(p.id))} />
            )}
            <Button label="Explain" variant="ghost" onPress={async () => {
              try { setInsights({ ...insights, [p.id]: await saveToBuyApi.insights(p.id) }); } catch (e) { setNotice(message(e)); }
            }} />
            {insights[p.id] && (
              <View>
                <Text style={styles.muted}>{insights[p.id].summary}</Text>
                <Text style={styles.muted}>{insights[p.id].shortfallExplanation}</Text>
                {!!insights[p.id].savingAdvice && <Text style={styles.muted}>{insights[p.id].savingAdvice}</Text>}
                {insights[p.id].suggestions.map((s) => <Text key={s} style={styles.muted}>• {s}</Text>)}
                <Text style={styles.muted}>{insights[p.id].notice}</Text>
              </View>
            )}
          </Card>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3] },
  h: { fontSize: fontSize.lg, fontWeight: '700' },
  row: { fontSize: fontSize.md },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: spacing[2], marginVertical: spacing[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});
