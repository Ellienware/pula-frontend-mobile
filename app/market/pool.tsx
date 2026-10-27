import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { poolApi } from '../../services/fundingApi';

/** Supplier driver pool. Drivers are invited and must accept; PULA Ride dispatches — the supplier never picks a driver per order. */
export default function DriverPoolScreen() {
  const qc = useQueryClient();
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['pool-members'], queryFn: () => poolApi.members() });
  const refresh = () => qc.invalidateQueries({ queryKey: ['pool-members'] });
  const fail = (e: unknown) => setMsg(e instanceof Error ? e.message : 'Something went wrong. Check your connection and try again.');
  const add = useMutation({ mutationFn: () => poolApi.add(phone.trim()), onSuccess: () => { setPhone(''); setMsg('Invitation sent. The driver must accept before they receive deliveries.'); refresh(); }, onError: fail });
  const remove = useMutation({ mutationFn: (id: string) => poolApi.remove(id), onSuccess: refresh, onError: fail });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Driver pool', headerStyle: { backgroundColor: colors.paper } }} />
      <Text style={styles.muted}>Drivers who deliver your wholesale orders. PULA Ride dispatches to your pool and a driver accepts each job.</Text>
      <View style={styles.card}>
        <Text style={styles.heading}>Invite a PULA driver by phone number</Text>
        <TextInput accessibilityLabel="Driver phone number" style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="e.g. 0821234567" placeholderTextColor={colors.muted2} />
        <Pressable accessibilityRole="button" style={[styles.btn, (!phone.trim() || add.isPending) && { opacity: 0.5 }]} disabled={!phone.trim() || add.isPending} onPress={() => add.mutate()}>
          <Text style={styles.btnText}>{add.isPending ? 'Sending…' : 'Send invitation'}</Text>
        </Pressable>
        {msg && <Text style={styles.muted}>{msg}</Text>}
      </View>
      {q.isLoading ? <LoadingState label="Loading pool…" /> :
        q.isError ? <ErrorState message="Could not load your pool. Your business needs the driver-pool capability." onRetry={q.refetch} error={q.error} /> :
        (q.data ?? []).length === 0 ? <Text style={styles.muted}>No drivers yet.</Text> :
        (q.data ?? []).map((m) => (
          <View key={m.id} style={[styles.card, styles.row]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heading}>{m.driverName}</Text>
              <Text style={styles.muted}>{m.phoneNumber} · {m.status === 'ACTIVE' ? 'Active' : m.status === 'PENDING' ? 'Invited — waiting for driver' : 'Removed'}</Text>
            </View>
            {m.status !== 'REMOVED' && <Pressable accessibilityRole="button" onPress={() => remove.mutate(m.id)}><Text style={styles.remove}>Remove</Text></Pressable>}
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], gap: spacing[4], paddingBottom: spacing[16] },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  heading: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3], color: colors.ink, fontSize: fontSize.sm },
  btn: { backgroundColor: colors.success, borderRadius: radius.md, padding: spacing[3], alignItems: 'center' },
  btnText: { color: colors.card, fontWeight: '700' },
  remove: { color: colors.dangerStrong, fontWeight: '700', fontSize: fontSize.sm },
});
