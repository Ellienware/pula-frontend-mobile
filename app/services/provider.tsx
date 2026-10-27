import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentStatusLabel } from '../../lib/statusLabels';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { formatMoney } from '../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { servicesApi } from '../../services/servicesApi';
import { MATERIALS_LABELS } from '../../types/services';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/**
 * Provider side: request inbox with quoting, and job status. Listings and the profile are managed on the web for now.
 * PULA calculates every quote total from these inputs; the customer cannot change it.
 */
export default function ProviderServicesScreen() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, { labour: string; hours: string; delivery: string }>>({});
  const inbox = useQuery({ queryKey: ['svc-inbox'], queryFn: servicesApi.inbox, retry: false });
  const jobs = useQuery({ queryKey: ['svc-jobs'], queryFn: servicesApi.providerBookings, retry: false });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['svc-inbox'] });
    void qc.invalidateQueries({ queryKey: ['svc-jobs'] });
  };
  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setNotice(null); refresh(); },
    onError: (e) => setNotice(message(e)),
  });

  if (inbox.isLoading) return <LoadingState />;
  if (inbox.isError) return <ErrorState message={message(inbox.error)} onRetry={() => inbox.refetch()} />;

  return (
    <>
      <Stack.Screen options={{ title: 'Provide services' }} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}>
        {notice && <Text style={styles.error}>{notice}</Text>}
        <Text style={styles.h}>Requests</Text>
        {inbox.data?.length === 0 && <Text style={styles.muted}>No requests yet.</Text>}
        {inbox.data?.map((r) => {
          const f = form[r.id] ?? { labour: '', hours: '', delivery: '' };
          const set = (patch: Partial<typeof f>) => setForm({ ...form, [r.id]: { ...f, ...patch } });
          const canQuote = r.status === 'SUBMITTED' || (r.status === 'QUOTED' && !r.quotes.some((q) => q.status === 'SUBMITTED'));
          return (
            <Card key={r.id}>
              <Text style={styles.h}>{r.listingName} · {r.status}</Text>
              <Text>{r.customerName}: {r.description}</Text>
              <Text style={styles.muted}>{r.location} · {MATERIALS_LABELS[r.materialsResponsibility]}</Text>
              {r.quotes.map((q) => (
                <Text key={q.id} style={styles.muted}>
                  v{q.versionNo}: {formatMoney(q.total, q.currency)} ({q.status}){q.customerMessage ? ` · asks: ${q.customerMessage}` : ''}
                </Text>
              ))}
              {canQuote && (
                <>
                  {r.pricingModel === 'HOURLY' && (
                    <TextInput accessibilityLabel="Hours worked" style={styles.input} keyboardType="decimal-pad" placeholder={`Hours (rate ${r.listingPrice ?? ''})`}
                      value={f.hours} onChangeText={(t) => set({ hours: t })} />
                  )}
                  {(r.pricingModel === 'QUOTE_REQUIRED' || r.pricingModel === 'STARTING_FROM') && (
                    <TextInput accessibilityLabel="Labour amount" style={styles.input} keyboardType="decimal-pad" placeholder="Labour amount" value={f.labour} onChangeText={(t) => set({ labour: t })} />
                  )}
                  <TextInput accessibilityLabel="Delivery (optional)" style={styles.input} keyboardType="decimal-pad" placeholder="Delivery (optional)" value={f.delivery} onChangeText={(t) => set({ delivery: t })} />
                  <Button label="Send quote (valid 7 days)" loading={run.isPending} onPress={() => run.mutate(() => servicesApi.quote(r.id, {
                    hours: f.hours ? Number(f.hours) : undefined, labourAmount: f.labour ? Number(f.labour) : undefined,
                    deliveryAmount: f.delivery ? Number(f.delivery) : undefined,
                    validUntil: new Date(Date.now() + 7 * 86400000).toISOString(),
                  }))} />
                  <Button label="Decline" variant="secondary" onPress={() => run.mutate(() => servicesApi.decline(r.id))} />
                </>
              )}
            </Card>
          );
        })}

        <Text style={styles.h}>Jobs</Text>
        {jobs.data?.length === 0 && <Text style={styles.muted}>No bookings yet.</Text>}
        {jobs.data?.map((b) => (
          <Card key={b.id}>
            <Text style={styles.h}>{b.listingName} · {b.status}</Text>
            <Text>{b.customerName} · {formatMoney(b.total, b.currency)} · payment: {paymentStatusLabel(b.paymentStatus).label}</Text>
            <View style={styles.row}>
              {b.status === 'BOOKED' && <Button label="Start job" onPress={() => run.mutate(() => servicesApi.start(b.id))} />}
              {b.status === 'IN_PROGRESS' && <Button label="Mark complete" onPress={() => run.mutate(() => servicesApi.complete(b.id))} />}
            </View>
          </Card>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3] },
  row: { flexDirection: 'row', gap: spacing[2] },
  h: { fontSize: fontSize.lg, fontWeight: '700' },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: spacing[2], marginVertical: spacing[2] },
});
