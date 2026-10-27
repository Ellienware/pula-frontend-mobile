import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { formatMoney } from '../../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, spacing } from '../../../constants/theme';
import { ApiError } from '../../../lib/apiClient';
import { branchApi } from '../../../services/branchApi';
import { marketApi } from '../../../services/marketApi';

/**
 * Parent-business sales by branch. Owners see every branch and the consolidated total; a manager or staff member with the report permission sees
 * only their own branches. Order totals net of completed refunds: not settled cash, and demo-wallet payments are simulated.
 */
export default function BranchReportScreen() {
  const [days, setDays] = useState(30);
  const q = useQuery({
    queryKey: ['branch-report', days],
    retry: false,
    queryFn: async () => {
      const mine = await marketApi.myBusiness().catch((e) => { if (e instanceof ApiError && e.status === 404) return null; throw e; });
      const businessId = mine?.id ?? (await branchApi.myAssignments())[0]?.businessId;
      if (!businessId) throw new Error('You are not part of a business yet.');
      const to = new Date();
      const from = new Date(to.getTime() - days * 86_400_000);
      return branchApi.report(businessId, from.toISOString(), to.toISOString());
    },
  });
  if (q.isLoading) return <LoadingState />;
  if (q.isError || !q.data) return <ErrorState message={q.error instanceof Error ? q.error.message : 'Report unavailable'} onRetry={() => q.refetch()} />;
  const r = q.data.report;
  const cur = 'ZAR';
  return (
    <>
      <Stack.Screen options={{ title: 'Branch report' }} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} />}>
        <View style={styles.row}>
          {[7, 30, 90].map((d) => <Button key={d} label={`${d} days`} variant={days === d ? 'primary' : 'secondary'} onPress={() => setDays(d)} />)}
        </View>
        <Text style={styles.muted}>{q.data.notice}</Text>
        <Card>
          {r.branches.map((b) => (
            <View key={b.branchId ?? 'none'} style={styles.line}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{b.branchName}</Text>
                <Text style={styles.muted}>{b.orders} orders · {b.units} units</Text>
              </View>
              <View>
                <Text style={styles.name}>{formatMoney(b.net, cur)}</Text>
                {b.refunded > 0 && <Text style={styles.muted}>after {formatMoney(b.refunded, cur)} refunded</Text>}
              </View>
            </View>
          ))}
          <View style={[styles.line, styles.total]}>
            <Text style={styles.name}>Total</Text>
            <Text style={styles.name}>{formatMoney(r.net, cur)}</Text>
          </View>
        </Card>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3] },
  row: { flexDirection: 'row', gap: spacing[2], flexWrap: 'wrap' },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[2], paddingVertical: spacing[2] },
  total: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: spacing[2] },
  name: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: colors.muted },
});
