import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { settlementApi } from '../../services/settlementApi';
import { SETTLEMENT_SOURCE_LABELS } from '../../types/settlement';
import type { SettlementExplanation } from '../../types/settlement';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/**
 * A seller's own settlements across retail, food, stock and services. Read-only: PULA calculates every figure, and a
 * settlement is paid out only after the sale is complete. Nothing on this screen can change a settlement.
 */
export default function SellerSettlementsScreen() {
  const list = useQuery({ queryKey: ['seller-settlements'], queryFn: settlementApi.mine });
  const summary = useQuery({ queryKey: ['seller-settlement-summary'], queryFn: settlementApi.summary });
  const [explained, setExplained] = useState<Record<string, SettlementExplanation>>({});
  const [notice, setNotice] = useState<string | null>(null);

  if (list.isLoading) return <LoadingState />;
  if (list.isError || !list.data) return <ErrorState message={message(list.error)} onRetry={() => list.refetch()} />;

  return (
    <>
      <Stack.Screen options={{ title: 'My settlements' }} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => { void list.refetch(); void summary.refetch(); }} />}
      >
        <DemoPaymentNotice kind="payout" />
        {notice && <Text style={styles.error}>{notice}</Text>}
        {summary.data && (
          <Card>
            <Text style={styles.h}>Overview</Text>
            <Text style={styles.row}>Paid out {formatMoney(summary.data.paid, 'ZAR')}</Text>
            <Text style={styles.muted}>On its way {formatMoney(summary.data.owed, 'ZAR')} · on hold {formatMoney(summary.data.onHold, 'ZAR')}</Text>
            {summary.data.bySource.map((t) => (
              <Text key={t.sourceType} style={styles.muted}>
                {SETTLEMENT_SOURCE_LABELS[t.sourceType]}: {t.count} sales · gross {formatMoney(t.gross, 'ZAR')} · you receive {formatMoney(t.sellerNet, 'ZAR')}
              </Text>
            ))}
          </Card>
        )}
        {list.data.length === 0 && (
          <Text style={styles.muted}>
            No settlements yet. One appears when a customer pays, and is paid out after the sale is complete.
          </Text>
        )}
        {list.data.map((s) => (
          <Card key={s.id}>
            <Text style={styles.h}>{SETTLEMENT_SOURCE_LABELS[s.sourceType]} · {s.status}</Text>
            <Text style={styles.row}>You receive {formatMoney(s.net, s.currency)}</Text>
            <Text style={styles.muted}>
              Gross {formatMoney(s.gross, s.currency)} · commission {formatMoney(s.commission, s.currency)} · fees {formatMoney(s.fixedFee + s.paymentFee, s.currency)} · refunded {formatMoney(s.refunded, s.currency)}
            </Text>
            {s.holdReason && <Text style={styles.muted}>On hold: {s.holdReason}</Text>}
            <Button label="How was this calculated?" variant="ghost" onPress={async () => {
              try { setExplained({ ...explained, [s.id]: await settlementApi.explain(s.id) }); } catch (e) { setNotice(message(e)); }
            }} />
            {explained[s.id] && (
              <View>
                {explained[s.id].points.map((p) => <Text key={p} style={styles.muted}>• {p}</Text>)}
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
});
