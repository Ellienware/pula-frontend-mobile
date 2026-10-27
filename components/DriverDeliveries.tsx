import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge } from './Card';
import { formatMoney } from './MoneyDisplay';
import { EmptyState } from './States';
import { colors, fontSize, spacing } from '../constants/theme';
import { DELIVERY_STATUS_LABELS } from '../lib/marketLabels';
import { deliveryApi } from '../services/deliveryApi';
import type { DeliveryRequestResponse } from '../types/api';

/**
 * Self-contained: manages its own data loading so it can be dropped into
 * the driver dashboard without threading extra props through, mirroring
 * the web app's own DriverDeliveries.tsx component and the pattern
 * DriverDashboard itself already uses for rides.
 */
export function DriverDeliveries() {
  const queryClient = useQueryClient();
  const openQuery = useQuery({ queryKey: ['deliveries-open'], queryFn: () => deliveryApi.browseOpen() });
  const mineQuery = useQuery({ queryKey: ['deliveries-mine'], queryFn: () => deliveryApi.mine() });

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['deliveries-open'] });
    queryClient.invalidateQueries({ queryKey: ['deliveries-mine'] });
  }

  const accept = useMutation({ mutationFn: (id: string) => deliveryApi.accept(id), onSuccess: invalidate });
  const pickedUp = useMutation({ mutationFn: (id: string) => deliveryApi.markPickedUp(id), onSuccess: invalidate });
  const delivered = useMutation({ mutationFn: (id: string) => deliveryApi.markDelivered(id), onSuccess: invalidate });
  const cancel = useMutation({ mutationFn: (id: string) => deliveryApi.cancel(id), onSuccess: invalidate });

  const open = openQuery.data?.content ?? [];
  const mine = mineQuery.data?.content ?? [];
  const activeMine = mine.filter((d) => d.status === 'ACCEPTED' || d.status === 'PICKED_UP');

  const anyBusy = accept.isPending || pickedUp.isPending || delivered.isPending || cancel.isPending;

  return (
    <View style={{ marginBottom: spacing[4] }}>
      <Text style={styles.sectionTitle}>Open deliveries</Text>
      {open.length === 0 ? (
        <EmptyState title="No open deliveries right now" description="New delivery jobs will show up here." />
      ) : (
        <View style={{ gap: spacing[3] }}>
          {open.map((d) => (
            <View key={d.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{d.businessName}</Text>
                <Text style={styles.rowMeta}>
                  {d.pickupLocation} → {d.dropoffLocation}
                </Text>
                {d.estimatedFee !== null ? <Text style={styles.rowMeta}>Est. fee: {formatMoney(d.estimatedFee, d.currency)}</Text> : null}
              </View>
              <Pressable accessibilityRole="button" style={styles.acceptButton} disabled={anyBusy} onPress={() => accept.mutate(d.id)}>
                <Text style={styles.acceptButtonText}>Accept</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <Text style={[styles.sectionTitle, { marginTop: spacing[5] }]}>My deliveries</Text>
      {activeMine.length === 0 ? (
        <EmptyState title="No active deliveries" description="Deliveries you accept will show up here." />
      ) : (
        <View style={{ gap: spacing[3] }}>
          {activeMine.map((d: DeliveryRequestResponse) => (
            <View key={d.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
                  <Text style={styles.rowTitle}>{d.businessName}</Text>
                  <Badge label={DELIVERY_STATUS_LABELS[d.status]} fg={colors.tealStrong} bg={colors.tealSoft} />
                </View>
                <Text style={styles.rowMeta}>
                  {d.pickupLocation} → {d.dropoffLocation}
                </Text>
              </View>
              <View style={{ gap: spacing[2] }}>
                {d.status === 'ACCEPTED' ? (
                  <Pressable accessibilityRole="button" style={styles.actionLink} disabled={anyBusy} onPress={() => pickedUp.mutate(d.id)}>
                    <Text style={styles.actionLinkText}>Mark picked up</Text>
                  </Pressable>
                ) : null}
                {d.status === 'PICKED_UP' ? (
                  <Pressable accessibilityRole="button" style={styles.actionLink} disabled={anyBusy} onPress={() => delivered.mutate(d.id)}>
                    <Text style={styles.actionLinkText}>Mark delivered</Text>
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" style={styles.actionLink} disabled={anyBusy} onPress={() => cancel.mutate(d.id)}>
                  <Text style={styles.cancelLinkText}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowTitle: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
  },
  rowMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  acceptButton: {
    backgroundColor: colors.teal,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: 999,
  },
  acceptButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
  actionLink: {
    paddingVertical: 2,
  },
  actionLinkText: {
    color: colors.tealStrong,
    fontWeight: '600',
    fontSize: fontSize.xs,
  },
  cancelLinkText: {
    color: colors.dangerStrong,
    fontWeight: '600',
    fontSize: fontSize.xs,
  },
});
