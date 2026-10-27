import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../../../components/Button';
import { Card } from '../../../../components/Card';
import { ErrorState, LoadingState } from '../../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../../constants/theme';
import { BranchOrdersSection } from '../../../../components/BranchOrdersSection';
import { BranchStockSection } from '../../../../components/BranchStockSection';
import { branchApi } from '../../../../services/branchApi';
import { ALL_BRANCH_PERMISSIONS, BRANCH_PERMISSION_LABELS, BRANCH_STATUS_LABELS } from '../../../../types/branch';
import type { BranchPermission, BranchRole, BranchStatus } from '../../../../types/branch';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
const confirm = (title: string, body: string) =>
  new Promise<boolean>((resolve) => Alert.alert(title, body,
    [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: 'Confirm', onPress: () => resolve(true) }],
    { cancelable: true, onDismiss: () => resolve(false) }));

/** Branch detail. Controls follow the caller's role, but the backend makes the real decision on every request. */
export default function BranchDetailScreen() {
  const { businessId, branchId } = useLocalSearchParams<{ businessId: string; branchId: string }>();
  const queryClient = useQueryClient();
  const branch = useQuery({ queryKey: ['branch', businessId, branchId], queryFn: () => branchApi.get(businessId, branchId) });
  const isStaffOnly = branch.data?.yourRole === 'STAFF';
  const staff = useQuery({
    queryKey: ['branch-staff', businessId, branchId], enabled: !!branch.data && !isStaffOnly,
    queryFn: () => branchApi.staff(businessId, branchId),
  });
  const [edit, setEdit] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [role, setRole] = useState<BranchRole>('STAFF');
  const [newPerms, setNewPerms] = useState<BranchPermission[]>([]);
  const [editingPerms, setEditingPerms] = useState<string | null>(null);
  const [permDraft, setPermDraft] = useState<BranchPermission[]>([]);
  const siblings = useQuery({ queryKey: ['branches', businessId], queryFn: () => branchApi.list(businessId), enabled: !!branch.data });

  if (branch.isLoading) return <LoadingState />;
  if (branch.isError || !branch.data) return <ErrorState message={message(branch.error)} onRetry={() => branch.refetch()} />;
  const b = branch.data;
  const isOwner = b.yourRole === 'OWNER';
  const canEdit = (isOwner || b.yourRole === 'MANAGER') && b.status !== 'CLOSED';

  async function run(fn: () => Promise<unknown>) {
    if (busy) return; // blocks double taps
    setBusy(true); setErr(null);
    try {
      await fn();
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['branch', businessId, branchId] }),
        queryClient.invalidateQueries({ queryKey: ['branch-staff', businessId, branchId] }),
        queryClient.invalidateQueries({ queryKey: ['branches'] }), queryClient.invalidateQueries({ queryKey: ['my-branch-assignments'] })]);
    } catch (e) { setErr(message(e)); } finally { setBusy(false); }
  }

  const startEdit = () => setEdit({
    name: b.name, branchCode: b.branchCode ?? '', address: b.address ?? '', suburb: b.suburb ?? '', city: b.city ?? '',
    province: b.province ?? '', postalCode: b.postalCode ?? '', phone: b.phone ?? '', email: b.email ?? '', hours: b.operatingHours.join('\n'),
    brandName: b.brandName ?? '', operatingModel: b.operatingModel, operatorName: b.operatorName ?? '',
  });
  const save = () => run(async () => {
    if (!edit) return;
    await branchApi.update(businessId, branchId, {
      name: edit.name, ...(isOwner ? { branchCode: edit.branchCode } : {}), address: edit.address, suburb: edit.suburb, city: edit.city,
      province: edit.province, postalCode: edit.postalCode, phone: edit.phone, email: edit.email,
      operatingHours: edit.hours.split('\n').map((h) => h.trim()).filter(Boolean),
      ...(isOwner ? { brandName: edit.brandName, operatingModel: edit.operatingModel as 'OWNED' | 'FRANCHISED', operatorName: edit.operatorName } : {}),
    });
    setEdit(null);
  });
  const changeStatus = async (to: BranchStatus) => {
    const body = to === 'CLOSED' ? 'Close this branch permanently? It stops taking orders, its history is kept, and it cannot be reopened.'
      : to === 'SUSPENDED' ? 'Suspend this branch? It stops taking new orders until you activate it again.' : 'Activate this branch?';
    if (await confirm('Change status', body)) await run(() => branchApi.setStatus(businessId, branchId, to));
  };
  const remove = async (userId: string, name: string) => {
    if (await confirm('Remove assignment', `Remove ${name} from this branch?`)) await run(() => branchApi.removeStaff(businessId, branchId, userId));
  };
  const field = (k: string, label: string, props: object = {}) => (
    <View key={k}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} value={edit?.[k] ?? ''} onChangeText={(v) => setEdit((s) => ({ ...(s as Record<string, string>), [k]: v }))} {...props} />
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: b.name }} />
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={branch.isRefetching} onRefresh={() => { void branch.refetch(); void staff.refetch(); }} />}>
        <Text style={styles.muted}>{b.businessName} · {BRANCH_STATUS_LABELS[b.status]} · Your role: {isOwner ? 'Owner' : b.yourRole === 'MANAGER' ? 'Manager' : 'Staff'}</Text>
        <Text style={styles.muted}>Not verified by PULA: details are as submitted.</Text>
        {err && <Text style={styles.error}>{err}</Text>}

        {!edit ? (
          <Card>
            {b.branchCode && <Text style={styles.body}>Code: {b.branchCode}</Text>}
            <Text style={styles.body}>Address: {[b.address, b.suburb, b.city, b.province, b.postalCode].filter(Boolean).join(', ') || 'Not added'}</Text>
            <Text style={styles.body}>Phone: {b.phone ?? 'Not added'}</Text>
            <Text style={styles.body}>Email: {b.email ?? 'Not added'}</Text>
            <Text style={styles.body}>Hours: {b.operatingHours.length ? b.operatingHours.join('; ') : 'Not added'}</Text>
            {(b.brandName || b.operatingModel === 'FRANCHISED') && (
              <Text style={styles.body}>
                Brand: {b.brandName ?? 'Not added'} · Operated {b.operatingModel === 'FRANCHISED' ? `by a franchisee${b.operatorName ? ` (${b.operatorName})` : ''}` : 'by the business itself'}
                {'\n'}Brand and operator are descriptive, entered by the business and not verified by PULA. Outlets sharing a brand are not assumed to be one legal entity.
              </Text>
            )}
            {canEdit && <Button label="Edit details" variant="secondary" onPress={startEdit} />}
          </Card>
        ) : (
          <Card>
            <Text style={styles.title}>Edit branch</Text>
            {field('name', 'Name')}
            {isOwner && field('branchCode', 'Branch code')}
            {field('address', 'Street address')}
            {field('suburb', 'Suburb')}
            {field('city', 'City')}
            {field('province', 'Province')}
            {field('postalCode', 'Postal code')}
            {field('phone', 'Telephone', { keyboardType: 'phone-pad' })}
            {field('email', 'Contact email', { keyboardType: 'email-address', autoCapitalize: 'none' })}
            {isOwner && field('brandName', 'Brand or trading name (optional, not verified)')}
            {isOwner && (
              <View style={styles.roleRow}>
                <Button label="Run by the business" variant={edit.operatingModel === 'OWNED' ? 'primary' : 'secondary'} onPress={() => setEdit((x) => ({ ...(x as Record<string, string>), operatingModel: 'OWNED' }))} />
                <Button label="Franchised" variant={edit.operatingModel === 'FRANCHISED' ? 'primary' : 'secondary'} onPress={() => setEdit((x) => ({ ...(x as Record<string, string>), operatingModel: 'FRANCHISED' }))} />
              </View>
            )}
            {isOwner && edit.operatingModel === 'FRANCHISED' && field('operatorName', 'Franchisee / operator name')}
            {field('hours', 'Operating hours (one line per entry)', { multiline: true })}
            <Button label={busy ? 'Saving…' : 'Save'} loading={busy} disabled={busy} onPress={save} />
            <Button label="Cancel" variant="ghost" onPress={() => { setEdit(null); setErr(null); }} />
          </Card>
        )}

        {isOwner && b.status !== 'CLOSED' && (
          <Card>
            <Text style={styles.title}>Branch status</Text>
            <Text style={styles.muted}>Suspended or closed branches cannot take new orders.</Text>
            {b.status === 'ACTIVE' && <Button label="Suspend" variant="secondary" disabled={busy} onPress={() => changeStatus('SUSPENDED')} />}
            {b.status === 'SUSPENDED' && <Button label="Activate" disabled={busy} onPress={() => changeStatus('ACTIVE')} />}
            <Button label="Close permanently" variant="danger" disabled={busy} onPress={() => changeStatus('CLOSED')} />
          </Card>
        )}

        {!isStaffOnly && (
          <Card>
            <Text style={styles.title}>Manager and staff</Text>
            {staff.isLoading && <LoadingState />}
            {staff.data?.length === 0 && <Text style={styles.muted}>Nobody is assigned to this branch yet.</Text>}
            {staff.data?.map((s) => (
              <View key={s.userId} style={styles.staffRow}>
                <Text style={styles.body}>{s.fullName} · {s.role === 'MANAGER' ? 'Manager' : 'Staff'} · {s.email ?? s.phone}</Text>
                <Text style={styles.muted}>{s.permissions.length ? s.permissions.map((p) => BRANCH_PERMISSION_LABELS[p]).join('; ') : 'No extra permissions (view only)'}</Text>
                {editingPerms === s.userId && (
                  <View style={{ gap: spacing[1] }}>
                    {ALL_BRANCH_PERMISSIONS.filter((p) => isOwner || b.yourPermissions.includes(p)).map((p) => (
                      <Button key={p} label={`${permDraft.includes(p) ? '☑' : '☐'} ${BRANCH_PERMISSION_LABELS[p]}`} variant="ghost"
                        onPress={() => setPermDraft((d) => (d.includes(p) ? d.filter((x) => x !== p) : [...d, p]))} />
                    ))}
                    <Button label="Save permissions" disabled={busy} onPress={() => run(async () => { await branchApi.setPermissions(businessId, branchId, s.userId, permDraft); setEditingPerms(null); })} />
                    <Button label="Cancel" variant="ghost" onPress={() => setEditingPerms(null)} />
                  </View>
                )}
                {(isOwner || (canEdit && s.role === 'STAFF')) && editingPerms !== s.userId && (
                  <Button label="Permissions" variant="secondary" disabled={busy} onPress={() => { setEditingPerms(s.userId); setPermDraft(s.permissions); }} />
                )}
                {(isOwner || (canEdit && s.role === 'STAFF')) && <Button label="Remove" variant="ghost" disabled={busy} onPress={() => remove(s.userId, s.fullName)} />}
              </View>
            ))}
            {canEdit && (
              <>
                <Text style={styles.label}>Add by registered email or phone number</Text>
                <TextInput accessibilityLabel="Add by registered email or phone number" style={styles.input} value={identifier} onChangeText={setIdentifier} autoCapitalize="none" />
                {isOwner && (
                  <View style={styles.roleRow}>
                    <Button label="Staff" variant={role === 'STAFF' ? 'primary' : 'secondary'} onPress={() => setRole('STAFF')} />
                    <Button label="Manager" variant={role === 'MANAGER' ? 'primary' : 'secondary'} onPress={() => setRole('MANAGER')} />
                  </View>
                )}
                <Text style={styles.muted}>Permissions (a manager gets all of them if you pick none)</Text>
                {ALL_BRANCH_PERMISSIONS.filter((p) => isOwner || b.yourPermissions.includes(p)).map((p) => (
                  <Button key={p} label={`${newPerms.includes(p) ? '☑' : '☐'} ${BRANCH_PERMISSION_LABELS[p]}`} variant="ghost"
                    onPress={() => setNewPerms((d) => (d.includes(p) ? d.filter((x) => x !== p) : [...d, p]))} />
                ))}
                <Button label="Assign" disabled={busy || !identifier.trim()} onPress={() => run(async () => {
                  await branchApi.assign(businessId, branchId, identifier.trim(), isOwner ? role : 'STAFF', newPerms.length ? newPerms : undefined);
                  setIdentifier(''); setNewPerms([]);
                })} />
              </>
            )}
          </Card>
        )}
        <BranchOrdersSection branch={b} />
        <BranchStockSection branch={b} siblings={siblings.data ?? []} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  body: { fontSize: fontSize.base, color: colors.ink },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  label: { fontSize: fontSize.sm, color: colors.muted, marginTop: spacing[2] },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[2], fontSize: fontSize.md, color: colors.ink },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
  staffRow: { gap: spacing[1] },
  roleRow: { flexDirection: 'row', gap: spacing[2] },
});
