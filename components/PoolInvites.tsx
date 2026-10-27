import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { poolApi } from '../services/fundingApi';

/** A driver must accept before joining a wholesaler's pool and receiving its delivery jobs. */
export function PoolInvites() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['pool-invites'], queryFn: () => poolApi.invites() });
  const respond = useMutation({
    mutationFn: (v: { id: string; accept: boolean }) => poolApi.respond(v.id, v.accept),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pool-invites'] }); qc.invalidateQueries({ queryKey: ['open-deliveries'] }); },
  });
  const rows = q.data ?? [];
  if (q.isError || rows.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Driver pool invitations</Text>
      {rows.map((i) => (
        <View key={i.id} style={{ gap: spacing[2] }}>
          <Text style={styles.body}>{i.businessName} invited you to deliver for them.</Text>
          <View style={{ flexDirection: 'row', gap: spacing[3] }}>
            <Pressable accessibilityRole="button" style={styles.accept} onPress={() => respond.mutate({ id: i.id, accept: true })}><Text style={styles.acceptText}>Accept</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => respond.mutate({ id: i.id, accept: false })}><Text style={styles.decline}>Decline</Text></Pressable>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[3] },
  title: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  body: { fontSize: fontSize.sm, color: colors.ink },
  accept: { backgroundColor: colors.success, paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderRadius: radius.md },
  acceptText: { color: colors.card, fontWeight: '700' },
  decline: { color: colors.muted, fontWeight: '700', paddingVertical: spacing[2] },
});
