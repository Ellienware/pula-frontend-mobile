import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Badge, Card } from '../../components/Card';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatMoney } from '../../components/MoneyDisplay';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { SIMULATED_NOTE, minorToDecimal, shareStatusLabel, shareStatusTone, summariseObligations } from '../../lib/splitBillLogic';
import { splitBillApi } from '../../services/splitBillApi';

const TONES = {
  success: { fg: colors.successStrong, bg: colors.successSoft },
  pending: { fg: colors.warning, bg: colors.warningSoft },
  failed: { fg: colors.dangerStrong, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.cardSunken },
  neutral: { fg: colors.muted, bg: colors.cardSunken },
} as const;

/** What I owe and what I am owed, across all circles. Answering and paying need no circle membership. */
export default function SplitBillsScreen() {
  const [role, setRole] = useState<'OWE' | 'OWED'>('OWE');
  const query = useQuery({ queryKey: ['split-bills', role], queryFn: () => splitBillApi.mine(role) });
  const rows = query.data ?? [];
  const totals = summariseObligations(rows);
  const cur = rows[0]?.currency ?? 'ZAR';

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => query.refetch()} />}>
      <Stack.Screen options={{ headerShown: true, title: 'Split bills', headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={styles.notice}>{SIMULATED_NOTE}</Text>
      <View style={styles.tabs}>
        {(['OWE', 'OWED'] as const).map((r) => (
          <Pressable key={r} accessibilityRole="tab" accessibilityState={{ selected: role === r }} onPress={() => setRole(r)} style={[styles.tab, role === r && styles.tabOn]}>
            <Text style={[styles.tabText, role === r && styles.tabTextOn]}>{r === 'OWE' ? 'I owe' : 'Owed to me'}</Text>
          </Pressable>
        ))}
      </View>

      {query.isLoading && <LoadingState />}
      {query.isError && <ErrorState message="Couldn't load your split bills." onRetry={query.refetch} error={query.error} />}
      {!query.isLoading && !query.isError && rows.length === 0 && (
        <EmptyState title={role === 'OWE' ? 'You owe nothing' : 'Nobody owes you'} description={role === 'OWE' ? 'Nothing to pay right now.' : 'Split a bill in a circle to track who owes what.'} />
      )}
      {totals.count > 0 && (
        <Text style={styles.total}>
          {totals.count} open · {formatMoney(Number(minorToDecimal(totals.outstandingMinor)), cur)}
          {totals.overdueMinor > 0 ? ` · ${formatMoney(Number(minorToDecimal(totals.overdueMinor)), cur)} overdue` : ''}
        </Text>
      )}
      <View style={{ gap: spacing[3] }}>
        {rows.map((r) => {
          const tone = TONES[shareStatusTone(r.share.status, r.share.overdue)];
          return (
            <Pressable key={r.share.id} accessibilityRole="button" accessibilityLabel={`Open ${r.title}`} onPress={() => router.push(`/split-bills/${r.expenseId}`)}>
              <Card sunken>
                <View style={styles.row}>
                  <Text style={styles.title}>{r.title}</Text>
                  <Text style={styles.title}>{formatMoney(r.share.amount, r.currency)}</Text>
                </View>
                <Text style={styles.meta}>{r.circleName} · {role === 'OWE' ? `pay ${r.counterpartyName}` : `${r.counterpartyName} owes you`}</Text>
                <View style={{ alignSelf: 'flex-start', marginTop: spacing[2] }}>
                  <Badge label={r.share.overdue ? 'Overdue' : shareStatusLabel(r.share.status, r.share.settlementMethod)} fg={tone.fg} bg={tone.bg} />
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  notice: { fontSize: fontSize.sm, color: colors.warning, backgroundColor: colors.warningSoft, padding: spacing[3], borderRadius: radius.md },
  tabs: { flexDirection: 'row', gap: spacing[2] },
  tab: { flex: 1, alignItems: 'center', paddingVertical: spacing[2], borderRadius: radius.full, borderWidth: 1, borderColor: colors.line },
  tabOn: { backgroundColor: colors.goldSoft, borderColor: colors.gold },
  tabText: { color: colors.ink, fontSize: fontSize.sm },
  tabTextOn: { fontWeight: '700' },
  total: { fontSize: fontSize.sm, color: colors.muted },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  title: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  meta: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
});
