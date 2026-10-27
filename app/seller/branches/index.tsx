import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { ApiError } from '../../../lib/apiClient';
import { branchApi } from '../../../services/branchApi';
import { marketApi } from '../../../services/marketApi';
import { BRANCH_STATUS_LABELS } from '../../../types/branch';

const EMPTY = { name: '', branchCode: '', address: '', suburb: '', city: '', province: '', postalCode: '', phone: '', email: '' };
const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/**
 * One parent business, many branches. The owner manages every branch; a manager or staff member only sees the branches they
 * are assigned to. Adding a branch never needs a second registration. Details are stored as submitted and are not verified by PULA.
 */
export default function BranchesScreen() {
  const queryClient = useQueryClient();
  const business = useQuery({
    queryKey: ['my-business'], retry: false,
    queryFn: async () => { try { return await marketApi.myBusiness(); } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; } },
  });
  const branches = useQuery({
    queryKey: ['branches', business.data?.id], enabled: !!business.data,
    queryFn: () => branchApi.list(business.data!.id),
  });
  const assignments = useQuery({ queryKey: ['my-branch-assignments'], queryFn: branchApi.myAssignments });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  if (business.isLoading) return <LoadingState />;
  if (business.isError) return <ErrorState message={message(business.error)} onRetry={() => business.refetch()} />;

  async function create() {
    if (saving || !business.data) return; // blocks double taps
    setFormError(null);
    if (!form.name.trim()) { setFormError('Branch name is required'); return; }
    setSaving(true);
    try {
      await branchApi.create(business.data.id, { ...form, name: form.name.trim() });
      setForm(EMPTY); setShowForm(false);
      await queryClient.invalidateQueries({ queryKey: ['branches'] });
    } catch (e) { setFormError(message(e)); } finally { setSaving(false); }
  }

  const refreshing = branches.isRefetching || assignments.isRefetching;
  return (
    <>
      <Stack.Screen options={{ title: 'Branches' }} />
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void branches.refetch(); void assignments.refetch(); }} />}>
        {business.data && (
          <>
            <Text style={styles.muted}>{business.data.name}: manage your outlets under one business profile. You do not need to register again to add a location.</Text>
            <Button label="Branch report" variant="secondary" onPress={() => router.push('/seller/branches/report')} />
            <Button label={showForm ? 'Cancel' : 'Add branch'} variant={showForm ? 'ghost' : 'primary'} onPress={() => { setShowForm((v) => !v); setFormError(null); }} />
            {showForm && (
              <Card>
                <Text style={styles.title}>New branch</Text>
                <Text style={styles.muted}>Only the name is required. Details are stored as submitted; PULA does not verify addresses or businesses.</Text>
                {([['name', 'Branch name *'], ['branchCode', 'Branch code (optional, unique in your business)'], ['address', 'Street address'],
                  ['suburb', 'Suburb'], ['city', 'City'], ['province', 'Province'], ['postalCode', 'Postal code'],
                  ['phone', 'Telephone'], ['email', 'Contact email']] as [keyof typeof EMPTY, string][]).map(([k, label]) => (
                  <View key={k}>
                    <Text style={styles.label}>{label}</Text>
                    <TextInput accessibilityLabel={label} style={styles.input} value={form[k]} onChangeText={set(k)} autoCapitalize={k === 'email' ? 'none' : 'sentences'}
                      keyboardType={k === 'phone' ? 'phone-pad' : k === 'email' ? 'email-address' : 'default'} maxLength={k === 'address' ? 500 : 255} />
                  </View>
                ))}
                {formError && <Text style={styles.error}>{formError}</Text>}
                <Button label={saving ? 'Saving…' : 'Save branch'} loading={saving} disabled={saving} onPress={create} />
              </Card>
            )}
            {branches.isLoading && <LoadingState />}
            {branches.isError && <ErrorState message={message(branches.error)} onRetry={() => branches.refetch()} />}
            {branches.data && branches.data.length === 0 && !showForm && (
              <EmptyState title="No branches yet" description="Your business works as a single location. Add a branch when you open another outlet."
                actionLabel="Add your first branch" onAction={() => setShowForm(true)} />
            )}
            {branches.data?.map((b) => (
              <Pressable accessibilityRole="button" key={b.id} onPress={() => router.push(`/seller/branches/${b.businessId}/${b.id}`)}>
                <Card>
                  <Text style={styles.title}>{b.name}{b.branchCode ? ` · ${b.branchCode}` : ''}</Text>
                  <Text style={styles.muted}>{[b.address, b.suburb, b.city].filter(Boolean).join(', ') || 'No address added'}</Text>
                  <Text style={styles.status}>{BRANCH_STATUS_LABELS[b.status]}</Text>
                </Card>
              </Pressable>
            ))}
          </>
        )}
        {assignments.data && assignments.data.length > 0 && (
          <>
            <Text style={styles.title}>Branches you work at</Text>
            {assignments.data.map((a) => (
              <Pressable accessibilityRole="button" key={a.branchId} onPress={() => router.push(`/seller/branches/${a.businessId}/${a.branchId}`)}>
                <Card>
                  <Text style={styles.title}>{a.branchName}</Text>
                  <Text style={styles.muted}>{a.businessName} · {a.role === 'MANAGER' ? 'Manager' : 'Staff'}</Text>
                  <Text style={styles.status}>{BRANCH_STATUS_LABELS[a.status]}</Text>
                </Card>
              </Pressable>
            ))}
          </>
        )}
        {!business.data && assignments.data && assignments.data.length === 0 && (
          <EmptyState title="No business or branch assignments" description="Create a business profile from the seller hub, or ask a business owner to assign you to a branch." />
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing[4], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  label: { fontSize: fontSize.sm, color: colors.muted, marginTop: spacing[2] },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[2], fontSize: fontSize.md, color: colors.ink },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
  status: { fontSize: fontSize.sm, fontWeight: '600', color: colors.goldStrong },
});
