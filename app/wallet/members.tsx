import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../../components/States';
import { LabeledInput, SimulatedBanner } from '../../components/wallet/shared';
import { StatusPill } from '../../components/wallet/rows';
import { colors, fontSize, spacing } from '../../constants/theme';
import { useWalletScope } from '../../lib/useWalletScope';
import { useGuard } from '../../lib/useGuard';
import { describeWalletError, roleDescription } from '../../lib/walletLogic';
import { businessApi, walletErrorOf } from '../../services/walletApi';
import type { BusinessMember, BusinessRole } from '../../types/wallet';

type Delegable = Exclude<BusinessRole, 'OWNER'>;

/**
 * Owner-only: who may act on this business wallet, and with which role. The owner comes from the business itself and can never
 * be added, demoted or removed here. The server enforces all of it; this screen just edits what the server allows.
 */
export default function MembersScreen() {
  const qc = useQueryClient();
  const sc = useWalletScope();
  const walletId = sc.walletParam;
  const q = useQuery({ queryKey: ['wallet', 'members', walletId], queryFn: () => businessApi.members(walletId as string), enabled: !!walletId });
  const [identifier, setIdentifier] = useState('');
  const [role, setRole] = useState<Delegable>('STAFF');
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<BusinessMember | null>(null);
  const add = useGuard();
  const change = useGuard();
  const remove = useGuard();

  if (!walletId) return <ErrorState message="No business wallet selected." />;
  if (q.isLoading) return <LoadingState />;
  if (q.isError || !q.data) return <ErrorState message="Could not load members. Only the business owner can manage them." onRetry={() => q.refetch()} />;
  const id: string = walletId;

  async function submit() {
    if (!identifier.trim()) { setError("Enter the person's email, phone number or wallet id"); return; }
    setError(null);
    await add.run(async () => {
      try { await businessApi.addMember(id, identifier.trim(), role); setIdentifier(''); await qc.invalidateQueries({ queryKey: ['wallet', 'members'] }); }
      catch (e) { setError(describeWalletError(walletErrorOf(e))); }
    });
  }
  async function setMemberRole(m: BusinessMember, r: Delegable) {
    await change.run(async () => {
      try { await businessApi.changeRole(id, m.memberId, r); await qc.invalidateQueries({ queryKey: ['wallet', 'members'] }); }
      catch (e) { setError(describeWalletError(walletErrorOf(e))); }
    });
  }
  async function doRemove() {
    if (!removing) return;
    await remove.run(async () => {
      try { await businessApi.removeMember(id, removing.memberId); await qc.invalidateQueries({ queryKey: ['wallet', 'members'] }); }
      catch (e) { setError(describeWalletError(walletErrorOf(e))); }
      setRemoving(null);
    });
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'People with access', headerStyle: { backgroundColor: colors.paper } }} />
      <SimulatedBanner compact />
      <Card>
        <Text style={styles.title}>Give someone access</Text>
        <LabeledInput label="Email, phone number or wallet id" value={identifier} onChangeText={setIdentifier} />
        <View style={styles.chips}>
          <Button label="Staff" variant={role === 'STAFF' ? 'primary' : 'ghost'} onPress={() => setRole('STAFF')} />
          <Button label="Finance" variant={role === 'FINANCE' ? 'primary' : 'ghost'} onPress={() => setRole('FINANCE')} />
        </View>
        <Text style={styles.hint}>{roleDescription(role)}</Text>
        {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
        <Button label="Give access" loading={add.loading} onPress={submit} />
      </Card>
      <Card>
        <Text style={styles.title}>People with access</Text>
        {q.data.map((m) => (
          <View key={m.memberId} style={styles.row} accessible accessibilityLabel={`${m.displayName}, ${roleDescription(m.role)}`}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{m.displayName}</Text>
              <Text style={styles.hint}>{roleDescription(m.role)}</Text>
              {m.owner ? null : (
                <View style={styles.chips}>
                  <Button label="Staff" variant={m.role === 'STAFF' ? 'primary' : 'ghost'} disabled={change.loading} onPress={() => setMemberRole(m, 'STAFF')} />
                  <Button label="Finance" variant={m.role === 'FINANCE' ? 'primary' : 'ghost'} disabled={change.loading} onPress={() => setMemberRole(m, 'FINANCE')} />
                  <Button label="Remove" variant="danger" onPress={() => setRemoving(m)} />
                </View>
              )}
            </View>
            {m.owner ? <StatusPill label="Owner" tone="info" /> : null}
          </View>
        ))}
      </Card>
      <ConfirmDialog visible={!!removing} destructive title="Remove access?"
        message={removing ? `${removing.displayName} will immediately lose access to this business wallet.` : ''}
        confirmLabel="Remove access" loading={remove.loading} onConfirm={doRemove} onCancel={() => setRemoving(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[2] },
  name: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
  hint: { color: colors.muted, fontSize: fontSize.xs, marginVertical: spacing[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginVertical: spacing[2] },
  row: { flexDirection: 'row', gap: spacing[3], paddingVertical: spacing[3], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  errorText: { color: colors.dangerStrong, marginBottom: spacing[2] },
});
