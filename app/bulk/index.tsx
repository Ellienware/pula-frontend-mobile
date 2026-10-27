import { useQuery } from '@tanstack/react-query';
import { humanise, paymentStatusLabel } from '../../lib/statusLabels';
import { Stack, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Badge, Card } from '../../components/Card';
import { formatMoney } from '../../components/MoneyDisplay';
import { ProgressBar } from '../../components/ProgressBar';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing, statusTone } from '../../constants/theme';
import { bulkApi } from '../../services/bulkApi';
import { BULK_ALLOCATION_LABELS, BULK_GROUP_LABELS } from '../../types/bulk';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';

type Tab = 'open' | 'mine' | 'purchases';
const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/** Discover bulk-purchase groups, see the groups you are in, your purchase history, and start a new group. */
export default function BulkIndexScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('open');
  const open = useQuery({ queryKey: ['bulk-open'], queryFn: () => bulkApi.open(), enabled: tab === 'open' });
  const mine = useQuery({ queryKey: ['bulk-mine'], queryFn: () => bulkApi.mine(), enabled: tab === 'mine' });
  const purchases = useQuery({ queryKey: ['bulk-purchases'], queryFn: () => bulkApi.myAllocations(), enabled: tab === 'purchases' });
  const active = tab === 'open' ? open : tab === 'mine' ? mine : purchases;

  const tabs: [Tab, string][] = [['open', 'Open groups'], ['mine', 'My groups'], ['purchases', 'My purchases']];
  return (
    <>
      <Stack.Screen options={{ title: 'Bulk buying' }} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={active.isRefetching} onRefresh={() => void active.refetch()} />}>
        <DemoPaymentNotice kind="checkout" />
        <Text style={styles.muted}>Buy together with other businesses to reach supplier minimums and unlock volume prices. Each business pays only for its own share.</Text>
        <Pressable onPress={() => router.push('/bulk/create')} accessibilityRole="button" style={styles.startBtn}><Text style={styles.startBtnText}>+ Start a bulk purchase</Text></Pressable>
        <View style={styles.tabs}>
          {tabs.map(([t, label]) => (
            <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
              <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {active.isLoading && <LoadingState />}
        {active.isError && <ErrorState message={message(active.error)} onRetry={() => void active.refetch()} />}

        {tab !== 'purchases' && (tab === 'open' ? open : mine).data && ((tab === 'open' ? open : mine).data!.content.length === 0
          ? <EmptyState title={tab === 'open' ? 'No open groups right now' : 'You are not in any group yet'} />
          : (tab === 'open' ? open : mine).data!.content.map((g) => {
              const tone = statusTone(g.status);
              const saving = g.basePricePerPack - g.currentPricePerPack;
              return (
                <Pressable accessibilityRole="button" key={g.id} onPress={() => router.push(`/bulk/${g.id}`)}>
                  <Card>
                    <Text style={styles.h}>{g.name}</Text>
                    <Badge label={BULK_GROUP_LABELS[g.status]} fg={tone.fg} bg={tone.bg} />
                    <Text style={styles.muted}>{g.productName} · {g.supplierBusinessName}</Text>
                    <ProgressBar percent={g.targetPacks > 0 ? Math.min(100, (g.aggregatePacks / g.targetPacks) * 100) : 0} />
                    <Text style={styles.row}>{g.aggregatePacks} of {g.targetPacks} packs · {g.participantCount} business(es) · supplier minimum {g.moqPacks}</Text>
                    <Text style={styles.row}>Price now {formatMoney(g.currentPricePerPack, g.currency)} per pack{saving > 0 ? ` (save ${formatMoney(saving, g.currency)})` : ''}</Text>
                  </Card>
                </Pressable>
              );
            }))}

        {tab === 'purchases' && purchases.data && (purchases.data.content.length === 0
          ? <EmptyState title="No bulk purchases yet" description="Your share, payment and delivery status will appear here once you join a group." />
          : purchases.data.content.map((a) => {
              const tone = statusTone(a.status);
              return (
                <Pressable accessibilityRole="button" key={a.id} onPress={() => router.push(`/bulk/${a.groupId}`)}>
                  <Card>
                    <Text style={styles.h}>{a.groupName}</Text>
                    <Badge label={BULK_ALLOCATION_LABELS[a.status]} fg={tone.fg} bg={tone.bg} />
                    <Text style={styles.row}>{a.allocatedPacks ?? a.confirmedPacks ?? a.requestedPacks} pack(s){a.total != null ? ` · you pay ${formatMoney(a.total, a.currency)}` : ''}</Text>
                    <Text style={styles.muted}>Payment: {paymentStatusLabel(a.paymentStatus).label}{a.paymentSimulated ? ' (simulated, no real money)' : ''}{a.fulfilmentStatus ? ` · Supplier order: ${humanise(a.fulfilmentStatus)}` : ''}</Text>
                    {a.refundDueAmount > 0 && <Text style={styles.warn}>{formatMoney(a.refundDueAmount, a.currency)} owed back to you (not yet refunded)</Text>}
                  </Card>
                </Pressable>
              );
            }))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  startBtn: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3], alignItems: 'center', backgroundColor: colors.card },
  startBtnText: { fontSize: fontSize.sm, fontWeight: '700', color: '#1f7a1e' },
  content: { padding: spacing[4], gap: spacing[3] },
  h: { fontSize: fontSize.lg, fontWeight: '700' },
  row: { fontSize: fontSize.md },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  warn: { fontSize: fontSize.sm, color: colors.dangerStrong },
  tabs: { flexDirection: 'row', gap: spacing[2], flexWrap: 'wrap' },
  tab: { paddingVertical: spacing[2], paddingHorizontal: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  tabOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  tabText: { fontSize: fontSize.sm },
  tabTextOn: { fontWeight: '700' },
});
