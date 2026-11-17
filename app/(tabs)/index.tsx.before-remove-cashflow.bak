import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Card } from '../../components/Card';
import { Icon, type IconName } from '../../components/Icon';
import { SkeletonList } from '../../components/Skeleton';
import { CircleCard } from '../../components/ListCards';
import { formatMoney } from '../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { circleApi } from '../../services/circleApi';
import { notificationApi } from '../../services/assistantApi';
import { moneyApi } from '../../services/moneyApi';

const QUICK_ACTIONS: { label: string; icon: IconName; hint: string; onPress: () => void }[] = [
  { label: 'Pay taxi', icon: 'ride', hint: 'Pay a taxi fare', onPress: () => router.push('/ride/pay-taxi') },
  { label: 'Shop', icon: 'market', hint: 'Browse the Market', onPress: () => router.push('/(tabs)/market') },
  { label: 'Save', icon: 'savings', hint: 'Circles, stokvels and Save-to-Buy', onPress: () => router.push('/(tabs)/circles') },
  { label: 'Wallet', icon: 'wallet', hint: 'Demo wallet', onPress: () => router.push('/wallet') },
  { label: 'Plan', icon: 'sprout', hint: 'PULA Future planning', onPress: () => router.push('/future') },
  { label: 'Cash flow', icon: 'trending', hint: 'Track income and spending', onPress: () => router.push('/(tabs)/money/cashflow') },
  { label: 'PULA AI', icon: 'message', hint: 'Ask the assistant', onPress: () => router.push('/ask-pula') },
];

/** Genuinely computed from the device's current time — not a fixed string. */
function timeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const circlesQuery = useQuery({ queryKey: ['circles'], queryFn: circleApi.list });
  const unreadQuery = useQuery({ queryKey: ['notifications-unread'], queryFn: notificationApi.unreadCount });
  const recentActivityQuery = useQuery({ queryKey: ['notifications'], queryFn: () => notificationApi.list({ size: 4 }) });
  const moneyBudgetQuery = useQuery({ queryKey: ['money-budget'], queryFn: moneyApi.getBudget, retry: false });
  const moneySummaryQuery = useQuery({ queryKey: ['money-income-summary'], queryFn: moneyApi.incomeSummary });

  // Group total contributed by currency — never sum across currencies (see
  // the audit's currency rule and MoneyDisplay's doc comment).
  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of circlesQuery.data ?? []) {
      map.set(c.currency, (map.get(c.currency) ?? 0) + c.totalContributed);
    }
    return Array.from(map.entries());
  }, [circlesQuery.data]);

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing[4] }]}
      refreshControl={<RefreshControl refreshing={circlesQuery.isRefetching} onRefresh={circlesQuery.refetch} />}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>
            {timeOfDayGreeting()}
            {user?.fullName ? `, ${user.fullName.split(' ')[0]}` : ''}
          </Text>
          <Text style={styles.subGreeting}>Here's what's happening today.</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/(tabs)/activity')}
            style={styles.bellButton}
            accessibilityRole="button"
            accessibilityLabel={(unreadQuery.data?.unread ?? 0) > 0 ? `Notifications, ${unreadQuery.data!.unread} unread` : 'Notifications'}
          >
            <Icon name="bell" size={20} color={colors.ink} />
            {(unreadQuery.data?.unread ?? 0) > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadQuery.data!.unread > 9 ? '9+' : unreadQuery.data!.unread}</Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable onPress={() => router.push('/(tabs)/profile')} accessibilityRole="button" accessibilityLabel="My PULA">
            <Avatar name={user?.fullName ?? '?'} />
          </Pressable>
        </View>
      </View>

      {/* Financial summary */}
      <Card style={{ marginBottom: spacing[5] }}>
        <Text style={styles.sectionLabel}>Recorded in your circles (demo)</Text>
        {circlesQuery.isLoading ? (
          <LoadingState label="Loading your totals…" />
        ) : circlesQuery.isError ? (
          <Text style={styles.emptyInline}>We couldn't load your totals. Pull down to try again.</Text>
        ) : totalsByCurrency.length === 0 ? (
          <Text style={styles.emptyInline}>Nothing saved yet — start a circle to get going.</Text>
        ) : (
          <View style={styles.totalsRow}>
            {totalsByCurrency.map(([currency, amount]) => (
              <Text key={currency} style={styles.totalAmount}>
                {formatMoney(amount, currency)}
              </Text>
            ))}
          </View>
        )}
      </Card>

      {/* Money Confidence snapshot — only shown once there's real data to show;
          never fabricates a figure the person hasn't actually entered. */}
      {(moneyBudgetQuery.data || (moneySummaryQuery.data?.buckets ?? []).some((b) => b.recordCount > 0)) && (
        <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/money')}>
          <Card style={{ marginBottom: spacing[5] }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionLabel}>Money Confidence</Text>
              <Text style={styles.seeAll}>Open →</Text>
            </View>
            <View style={{ gap: spacing[2] }}>
              {moneyBudgetQuery.data && (
                <View style={styles.moneyRow}>
                  <Text style={styles.moneyRowLabel}>{moneyBudgetQuery.data.label}</Text>
                  <Text style={styles.moneyRowValue}>
                    {formatMoney(moneyBudgetQuery.data.totalAllocated, moneyBudgetQuery.data.currency)}
                  </Text>
                </View>
              )}
              {moneySummaryQuery.data?.averagePerBucket != null && (
                <View style={styles.moneyRow}>
                  <Text style={styles.moneyRowLabel}>Avg. weekly income</Text>
                  <Text style={styles.moneyRowValue}>
                    {formatMoney(moneySummaryQuery.data.averagePerBucket, moneySummaryQuery.data.currency)}
                  </Text>
                </View>
              )}
            </View>
          </Card>
        </Pressable>
      )}

      {/* Quick actions */}
      <Text style={styles.sectionTitle}>Quick actions</Text>
      <View style={styles.actionsGrid}>
        {QUICK_ACTIONS.map((action) => (
          <Pressable key={action.label} onPress={action.onPress} style={styles.actionTile} accessibilityRole="button" accessibilityLabel={action.label} accessibilityHint={action.hint}>
            <Icon name={action.icon} size={24} color={colors.textGreen} />
            <Text style={styles.actionLabel}>{action.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Recent activity */}
      {(recentActivityQuery.data?.content.length ?? 0) > 0 ? (
        <>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Pressable onPress={() => router.push('/(tabs)/activity')} accessibilityRole="button" accessibilityLabel="See all activity" hitSlop={8}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          <Card style={{ marginBottom: spacing[6] }}>
            {(recentActivityQuery.data?.content ?? []).map((n, index) => (
              <View key={n.id} style={[styles.activityRow, index > 0 && styles.activityRowBorder]}>
                <Text style={styles.activityMessage} numberOfLines={2}>
                  {n.message}
                </Text>
                <Text style={styles.activityTime}>{new Date(n.createdAt).toLocaleDateString()}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {/* Active circles */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Your circles</Text>
        <Pressable onPress={() => router.push('/(tabs)/circles')} accessibilityRole="button" accessibilityLabel="See all circles" hitSlop={8}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>

      {circlesQuery.isLoading ? (
        <SkeletonList rows={2} label="Loading your circles" />
      ) : circlesQuery.isError ? (
        <ErrorState message="We couldn't load your circles." onRetry={circlesQuery.refetch} error={circlesQuery.error} />
      ) : (circlesQuery.data ?? []).length === 0 ? (
        <EmptyState
          title="No circles yet"
          description="Create your first savings circle to get started."
          actionLabel="Create Circle"
          onAction={() => router.push('/(tabs)/circles/create')}
        />
      ) : (
        <View style={{ gap: spacing[3] }}>
          {(circlesQuery.data ?? []).slice(0, 3).map((circle) => (
            <CircleCard key={circle.id} circle={circle} onPress={() => router.push(`/circle/${circle.id}`)} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[16],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[5],
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.cardSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellGlyph: {
    fontSize: fontSize.md,
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.dangerStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
  activityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing[2],
  },
  activityRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  activityMessage: {
    fontSize: fontSize.sm,
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  activityTime: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  greeting: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    color: colors.ink,
  },
  subGreeting: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: spacing[2],
  },
  emptyInline: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  totalsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[4],
  },
  totalAmount: {
    fontSize: fontSize['2xl'],
    fontWeight: '800',
    color: colors.ink,
  },
  moneyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  moneyRowLabel: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  moneyRowValue: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[2],
  },
  seeAll: {
    color: colors.tealStrong,
    fontWeight: '600',
    fontSize: fontSize.sm,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
    marginBottom: spacing[6],
  },
  actionTile: {
    width: '30%',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: spacing[4],
    alignItems: 'center',
    gap: spacing[1],
  },
  actionGlyph: {
    fontSize: 22,
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.ink,
    textAlign: 'center',
  },
});
