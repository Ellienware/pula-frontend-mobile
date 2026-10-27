import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge, Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import {
  AddMemberSheet,
  CreateExpenseSheet,
  CreateGoalSheet,
  CreatePaymentRequestSheet,
  CreateRecurringSheet,
} from '../../../components/CircleForms';
import { PaymentConfirmation } from '../../../components/ConfirmDialog';
import { formatMoney, MoneyDisplay } from '../../../components/MoneyDisplay';
import { ProgressBar } from '../../../components/ProgressBar';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing, statusTone } from '../../../constants/theme';
import { ApiError, NetworkError } from '../../../lib/apiClient';
import { circleApi } from '../../../services/circleApi';
import type { PaymentRequestResponse } from '../../../types/api';
import { DemoPaymentNotice } from '../../../components/DemoPaymentNotice';

type SectionKey = 'members' | 'goals' | 'expenses' | 'requests' | 'recurring' | 'activity';

const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: 'members', label: 'Members' },
  { key: 'goals', label: 'Goals' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'requests', label: 'Requests' },
  { key: 'recurring', label: 'Recurring' },
  { key: 'activity', label: 'Activity' },
];

const circleTypeLabel: Record<string, string> = {
  SAVINGS_GOAL: 'Savings Goal',
  ROTATING: 'Rotating',
  EXPENSE_POOL: 'Expense Pool',
  STOKVEL: 'Stokvel',
};

export default function CircleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<SectionKey>('members');
  const [openSheet, setOpenSheet] = useState<'member' | 'goal' | 'expense' | 'request' | 'recurring' | null>(null);
  const [fulfilling, setFulfilling] = useState<PaymentRequestResponse | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const circleQuery = useQuery({ queryKey: ['circle', id], queryFn: () => circleApi.get(id) });
  const membersQuery = useQuery({
    queryKey: ['circle-members', id],
    queryFn: () => circleApi.members(id),
    enabled: section === 'members',
  });
  const goalsQuery = useQuery({
    queryKey: ['circle-goals', id],
    queryFn: () => circleApi.goals(id),
    enabled: section === 'goals',
  });
  const expensesQuery = useQuery({
    queryKey: ['circle-expenses', id],
    queryFn: () => circleApi.expenses(id),
    enabled: section === 'expenses',
  });
  const requestsQuery = useQuery({
    queryKey: ['circle-requests', id],
    queryFn: () => circleApi.paymentRequests(id),
    enabled: section === 'requests',
  });
  const recurringQuery = useQuery({
    queryKey: ['circle-recurring', id],
    queryFn: () => circleApi.recurring(id),
    enabled: section === 'recurring',
  });
  const activityQuery = useQuery({
    queryKey: ['circle-activity', id],
    queryFn: () => circleApi.activity(id),
    enabled: section === 'activity',
  });

  const fulfilRequest = useMutation({
    mutationFn: (req: PaymentRequestResponse) => circleApi.contribute(id, { amount: req.amountPerMember, paymentRequestId: req.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['circle-requests', id] });
      queryClient.invalidateQueries({ queryKey: ['circle', id] });
      queryClient.invalidateQueries({ queryKey: ['circle-activity', id] });
      setFulfilling(null);
      setActionError(null);
    },
    onError: (err) => {
      setActionError(err instanceof NetworkError ? "Couldn't confirm this payment — check Activity before trying again." : err instanceof ApiError ? err.message : 'Payment failed.');
      setFulfilling(null);
    },
  });

  const recurringAction = useMutation({
    mutationFn: ({ planId, action }: { planId: string; action: 'pause' | 'resume' | 'cancel' | 'generate' }) => {
      if (action === 'pause') return circleApi.pauseRecurring(id, planId);
      if (action === 'resume') return circleApi.resumeRecurring(id, planId);
      if (action === 'cancel') return circleApi.cancelRecurring(id, planId);
      return circleApi.generateRecurringPeriod(id, planId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['circle-recurring', id] }),
    onError: (err) => setActionError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not update this plan.'),
  });

  const payDue = useMutation({
    mutationFn: (dueId: string) => circleApi.payDue(id, dueId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['circle-recurring', id] });
      queryClient.invalidateQueries({ queryKey: ['circle', id] });
      setActionError(null);
    },
    onError: (err) => {
      setActionError(err instanceof NetworkError ? "Couldn't confirm this payment — check the plan before trying again." : err instanceof ApiError ? err.message : 'Payment failed.');
    },
  });

  if (circleQuery.isLoading) return <LoadingState label="Loading circle…" />;
  if (circleQuery.isError || !circleQuery.data) {
    return <ErrorState message="We couldn't load this circle." onRetry={circleQuery.refetch} error={circleQuery.error} />;
  }

  const circle = circleQuery.data;
  const percent = circle.progressPercent ?? 0;

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: circle.name, headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={circleQuery.isRefetching} onRefresh={circleQuery.refetch} />}
      >
        <DemoPaymentNotice kind="contribution" />
        {/* Financial summary + progress */}
        <Card style={{ marginBottom: spacing[4] }}>
          <View style={styles.summaryHeaderRow}>
            <Text style={styles.circleTypeLabel}>{circleTypeLabel[circle.type] ?? circle.type}</Text>
            <Text style={styles.memberCount}>
              {circle.memberCount} member{circle.memberCount === 1 ? '' : 's'}
            </Text>
          </View>
          <MoneyDisplay amount={circle.totalContributed} currency={circle.currency} size="xl" />
          {circle.description ? <Text style={styles.description}>{circle.description}</Text> : null}

          {circle.goalAmount ? (
            <View style={{ marginTop: spacing[3] }}>
              <ProgressBar percent={percent} />
              <Text style={styles.progressLabel}>
                {percent}% of {formatMoney(circle.goalAmount, circle.currency)}
              </Text>
            </View>
          ) : null}

          {/* Primary action */}
          <Button
            label="Contribute"
            onPress={() => router.push(`/circle/${id}/contribute`)}
            fullWidth
            size="lg"
            style={{ marginTop: spacing[4] }}
          />
        </Card>

        {/* Section tabs — scrollable now that there are six of them; a fixed
            equal-width row would cram "Recurring"/"Requests" on 320-375px
            screens. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabRow}>
          {SECTIONS.map((s) => (
            <Pressable accessibilityRole="button" key={s.key} onPress={() => setSection(s.key)} style={[styles.tab, section === s.key && styles.tabActive]}>
              <Text style={[styles.tabLabel, section === s.key && styles.tabLabelActive]}>{s.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {section === 'members' && (
          <>
            <SectionActionRow label="Add a member" onPress={() => setOpenSheet('member')} />
            <SectionBody
              query={membersQuery}
              emptyTitle="No members yet"
              render={() => (
                <View style={{ gap: spacing[3] }}>
                  {(membersQuery.data ?? []).map((m) => (
                    <View key={m.membershipId} style={styles.memberRow}>
                      <Avatar name={m.fullName} size={36} />
                      <View style={{ marginLeft: spacing[3], flex: 1 }}>
                        <Text style={styles.memberName}>{m.fullName}</Text>
                        <Text style={styles.memberEmail}>{m.email}</Text>
                      </View>
                      <Badge label={m.role} fg={colors.tealStrong} bg={colors.tealSoft} />
                    </View>
                  ))}
                </View>
              )}
            />
          </>
        )}

        {section === 'goals' && (
          <>
            <SectionActionRow label="New goal" onPress={() => setOpenSheet('goal')} />
            <SectionBody
              query={goalsQuery}
              emptyTitle="No goals yet"
              emptyDescription="Set a savings target for this circle."
              render={() => (
                <View style={{ gap: spacing[3] }}>
                  {(goalsQuery.data ?? []).map((g) => {
                    const tone = statusTone(g.status);
                    return (
                      <Card key={g.id} sunken>
                        <View style={styles.goalHeaderRow}>
                          <Text style={styles.goalTitle}>{g.title}</Text>
                          <Badge label={g.status} fg={tone.fg} bg={tone.bg} />
                        </View>
                        <ProgressBar percent={g.progressPercent ?? 0} tone="teal" />
                        <Text style={styles.progressLabel}>
                          {formatMoney(g.raisedAmount, circle.currency)} of {formatMoney(g.targetAmount, circle.currency)}
                        </Text>
                      </Card>
                    );
                  })}
                </View>
              )}
            />
          </>
        )}

        {section === 'expenses' && (
          <>
            <SectionActionRow label="Split a bill" onPress={() => setOpenSheet('expense')} />
            <Pressable accessibilityRole="link" onPress={() => router.push('/split-bills')} style={styles.sectionActionRow}>
              <Text style={styles.sectionActionText}>My split bills</Text>
            </Pressable>
            <SectionBody
              query={expensesQuery}
              emptyTitle="No expenses yet"
              emptyDescription="Log a shared expense to split it among members."
              render={() => (
                <View style={{ gap: spacing[3] }}>
                  {(expensesQuery.data ?? []).map((e) => (
                    <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`Open ${e.description}`} onPress={() => router.push(`/split-bills/${e.id}`)}>
                      <Card sunken>
                        <View style={styles.goalHeaderRow}>
                          <Text style={styles.goalTitle}>{e.description}</Text>
                          <MoneyDisplay amount={e.amount} currency={e.currency} size="sm" />
                        </View>
                        <Text style={styles.expenseMeta}>
                          Paid by {e.paidByName} · {e.settlementState === 'CANCELLED' ? 'cancelled' : `${formatMoney(e.outstandingAmount, e.currency)} owed`}
                        </Text>
                      </Card>
                    </Pressable>
                  ))}
                </View>
              )}
            />
          </>
        )}

        {section === 'requests' && (
          <>
            <SectionActionRow label="Request payment" onPress={() => setOpenSheet('request')} />
            <SectionBody
              query={requestsQuery}
              emptyTitle="No payment requests"
              emptyDescription="Ask every member to pay a fixed amount."
              render={() => (
                <View style={{ gap: spacing[3] }}>
                  {(requestsQuery.data ?? []).map((r) => {
                    const tone = statusTone(r.status);
                    return (
                      <Card key={r.id} sunken>
                        <View style={styles.goalHeaderRow}>
                          <MoneyDisplay amount={r.amountPerMember} currency={circle.currency} size="sm" />
                          <Badge label={r.status} fg={tone.fg} bg={tone.bg} />
                        </View>
                        {r.note ? <Text style={styles.expenseMeta}>{r.note}</Text> : null}
                        <Text style={styles.expenseMeta}>
                          Requested by {r.requestedByName}
                          {r.dueDate ? ` · due ${new Date(r.dueDate).toLocaleDateString()}` : ''}
                        </Text>
                        {r.status === 'OPEN' ? (
                          <Button label="Pay Now" onPress={() => setFulfilling(r)} size="md" style={{ marginTop: spacing[3] }} />
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              )}
            />
          </>
        )}

        {section === 'recurring' && (
          <>
            <SectionActionRow label="New recurring plan" onPress={() => setOpenSheet('recurring')} />
            <SectionBody
              query={recurringQuery}
              emptyTitle="No recurring plans"
              emptyDescription="Set up dues that repeat weekly, monthly, or on another schedule."
              render={() => (
                <View style={{ gap: spacing[3] }}>
                  {(recurringQuery.data ?? []).map((plan) => {
                    const tone = statusTone(plan.status);
                    const latestPeriod = plan.periods[plan.periods.length - 1];
                    return (
                      <Card key={plan.id} sunken>
                        <View style={styles.goalHeaderRow}>
                          <Text style={styles.goalTitle}>{plan.title}</Text>
                          <Badge label={plan.status} fg={tone.fg} bg={tone.bg} />
                        </View>
                        <Text style={styles.expenseMeta}>
                          {formatMoney(plan.amountPerMember, plan.currency)} · {plan.frequency.charAt(0) + plan.frequency.slice(1).toLowerCase()}
                          {plan.nextDueDate ? ` · next due ${new Date(plan.nextDueDate).toLocaleDateString()}` : ''}
                        </Text>
                        <Text style={styles.expenseMeta}>{formatMoney(plan.totalCollected, plan.currency)} collected so far</Text>

                        {latestPeriod ? (
                          <View style={{ marginTop: spacing[3], gap: spacing[2] }}>
                            <Text style={styles.periodLabel}>
                              {latestPeriod.label} · {latestPeriod.paidCount}/{latestPeriod.expectedCount} paid
                            </Text>
                            {latestPeriod.dues
                              .filter((d) => d.status === 'PENDING')
                              .slice(0, 3)
                              .map((due) => (
                                <View key={due.id} style={styles.dueRow}>
                                  <Text style={styles.dueMemberName}>{due.memberName}</Text>
                                  <Button label="Mark Paid" onPress={() => payDue.mutate(due.id)} size="md" variant="secondary" loading={payDue.isPending} />
                                </View>
                              ))}
                          </View>
                        ) : null}

                        <View style={styles.planActionsRow}>
                          {plan.status === 'ACTIVE' ? (
                            <Pressable accessibilityRole="button" onPress={() => recurringAction.mutate({ planId: plan.id, action: 'pause' })}>
                              <Text style={styles.planActionText}>Pause</Text>
                            </Pressable>
                          ) : plan.status === 'PAUSED' ? (
                            <Pressable accessibilityRole="button" onPress={() => recurringAction.mutate({ planId: plan.id, action: 'resume' })}>
                              <Text style={styles.planActionText}>Resume</Text>
                            </Pressable>
                          ) : null}
                          {plan.status !== 'CANCELLED' && plan.status !== 'COMPLETED' ? (
                            <Pressable accessibilityRole="button" onPress={() => recurringAction.mutate({ planId: plan.id, action: 'cancel' })}>
                              <Text style={[styles.planActionText, styles.planActionDanger]}>Cancel</Text>
                            </Pressable>
                          ) : null}
                          {plan.status === 'ACTIVE' ? (
                            <Pressable accessibilityRole="button" onPress={() => recurringAction.mutate({ planId: plan.id, action: 'generate' })}>
                              <Text style={styles.planActionText}>Generate Next Period</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </Card>
                    );
                  })}
                </View>
              )}
            />
          </>
        )}

        {section === 'activity' && (
          <SectionBody
            query={activityQuery}
            emptyTitle="No activity yet"
            render={() => (
              <View style={{ gap: spacing[3] }}>
                {(activityQuery.data ?? []).map((a) => (
                  <View key={a.id} style={styles.activityRow}>
                    <View style={styles.activityDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.activityMessage}>{a.message}</Text>
                      <Text style={styles.activityTime}>{new Date(a.createdAt).toLocaleString()}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          />
        )}

        {actionError ? <Text style={styles.actionErrorText}>{actionError}</Text> : null}
      </ScrollView>

      <AddMemberSheet visible={openSheet === 'member'} circleId={id} onClose={() => setOpenSheet(null)} />
      <CreateGoalSheet visible={openSheet === 'goal'} circleId={id} onClose={() => setOpenSheet(null)} />
      <CreateExpenseSheet visible={openSheet === 'expense'} circleId={id} onClose={() => setOpenSheet(null)} />
      <CreatePaymentRequestSheet visible={openSheet === 'request'} circleId={id} onClose={() => setOpenSheet(null)} />
      <CreateRecurringSheet visible={openSheet === 'recurring'} circleId={id} onClose={() => setOpenSheet(null)} />

      <PaymentConfirmation
        visible={!!fulfilling}
        actionTitle="Pay Request"
        lines={fulfilling ? [{ label: 'Requested by', value: fulfilling.requestedByName }] : []}
        amount={fulfilling?.amountPerMember ?? 0}
        currency={circle.currency}
        loading={fulfilRequest.isPending}
        onConfirm={() => fulfilling && fulfilRequest.mutate(fulfilling)}
        onCancel={() => setFulfilling(null)}
      />
    </View>
  );
}

function SectionActionRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.sectionActionRow}>
      <Text style={styles.sectionActionText}>＋ {label}</Text>
    </Pressable>
  );
}

function SectionBody<T>({
  query,
  render,
  emptyTitle,
  emptyDescription,
}: {
  query: { isLoading: boolean; isError: boolean; error?: unknown; data: T[] | undefined; refetch: () => void };
  render: () => React.ReactNode;
  emptyTitle: string;
  emptyDescription?: string;
}) {
  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Couldn't load this section." onRetry={query.refetch} error={query.error} />;
  if (!query.data || query.data.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  return <>{render()}</>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  summaryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing[2],
  },
  circleTypeLabel: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.tealStrong,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  memberCount: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  description: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: spacing[2],
  },
  progressLabel: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[1],
  },
  tabScroll: {
    marginBottom: spacing[4],
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.cardSunken,
    borderRadius: radius.md,
    padding: 4,
    gap: 2,
  },
  tab: {
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.card,
  },
  tabLabel: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.muted,
  },
  tabLabelActive: {
    color: colors.ink,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberName: {
    fontSize: fontSize.base,
    fontWeight: '600',
    color: colors.ink,
  },
  memberEmail: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  goalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  goalTitle: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  expenseMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[1],
  },
  activityRow: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  activityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.gold,
    marginTop: 6,
  },
  activityMessage: {
    fontSize: fontSize.sm,
    color: colors.ink,
  },
  activityTime: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  sectionActionRow: {
    alignSelf: 'flex-start',
    marginBottom: spacing[3],
  },
  sectionActionText: {
    color: colors.tealStrong,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
  periodLabel: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.ink,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  dueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dueMemberName: {
    fontSize: fontSize.sm,
    color: colors.ink,
  },
  planActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[4],
    marginTop: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing[3],
  },
  planActionText: {
    color: colors.tealStrong,
    fontWeight: '700',
    fontSize: fontSize.xs,
  },
  planActionDanger: {
    color: colors.dangerStrong,
  },
  actionErrorText: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    textAlign: 'center',
    marginTop: spacing[3],
  },
});
