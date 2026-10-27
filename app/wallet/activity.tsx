import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { SimulatedBanner } from '../../components/wallet/shared';
import { TransactionRow } from '../../components/wallet/rows';
import { colors, fontSize, spacing } from '../../constants/theme';
import { useGuard } from '../../lib/useGuard';
import { describeWalletError } from '../../lib/walletLogic';
import { walletErrorOf, type WalletScope } from '../../services/walletApi';
import { useWalletScope } from '../../lib/useWalletScope';
import type { TransactionFilter, WalletTransaction } from '../../types/wallet';

const FILTERS: { label: string; filter: TransactionFilter }[] = [
  { label: 'All', filter: {} },
  { label: 'Money in', filter: { direction: 'IN' } },
  { label: 'Money out', filter: { direction: 'OUT' } },
  { label: 'Pending', filter: { status: 'PENDING' } },
];

export default function ActivityScreen() {
  const qc = useQueryClient();
  const [idx, setIdx] = useState(0);
  const [page, setPage] = useState(0);
  const [cancelTx, setCancelTx] = useState<WalletTransaction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancel = useGuard();
  const sc = useWalletScope();
  const scope0 = sc.scope;
  const q = useQuery({ queryKey: ['wallet', 'activity', scope0?.key, idx, page], queryFn: () => (scope0 as WalletScope).transactions(page, FILTERS[idx].filter), enabled: !!scope0 });

  async function doCancel() {
    if (!cancelTx || !scope0) return;
    const scope: WalletScope = scope0;
    await cancel.run(async () => {
      try { await scope.cancelWithdrawal(cancelTx.reference); await qc.invalidateQueries({ queryKey: ['wallet'] }); }
      catch (e) { setError(describeWalletError(walletErrorOf(e))); }
      setCancelTx(null);
    });
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Wallet activity', headerStyle: { backgroundColor: colors.paper } }} />
      <SimulatedBanner compact />
      <View style={styles.chips}>
        {FILTERS.map((f, i) => <Button key={f.label} label={f.label} variant={idx === i ? 'primary' : 'ghost'} onPress={() => { setIdx(i); setPage(0); }} />)}
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
      <Card>
        {sc.loading || q.isLoading ? <LoadingState /> : q.isError || !q.data ? <ErrorState message="Could not load your activity. Nothing was changed." onRetry={() => q.refetch()} />
          : q.data.items.length === 0 ? <Text style={styles.hint}>No simulated transactions here yet.</Text>
          : q.data.items.map((t) => <TransactionRow key={t.reference} tx={t} onCancelWithdrawal={setCancelTx} />)}
      </Card>
      {q.data && q.data.totalPages > 1 ? (
        <View style={styles.pager}>
          <Button label="Previous" variant="ghost" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Text style={styles.hint}>Page {q.data.page + 1} of {q.data.totalPages}</Text>
          <Button label="Next" variant="ghost" disabled={q.data.page + 1 >= q.data.totalPages} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
      <ConfirmDialog visible={!!cancelTx} title="Cancel simulated withdrawal?"
        message={cancelTx ? `${formatMoney(Number(cancelTx.amount), cancelTx.currency)} (${cancelTx.reference})\nThe held demo funds go back to your wallet.` : ''}
        confirmLabel="Cancel withdrawal" cancelLabel="Keep it" loading={cancel.loading} onConfirm={doCancel} onCancel={() => setCancelTx(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  hint: { color: colors.muted, fontSize: fontSize.sm },
  errorText: { color: colors.dangerStrong },
  pager: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
