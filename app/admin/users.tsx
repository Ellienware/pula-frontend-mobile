import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { RequireAdmin } from '../../components/RequireAdmin';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { adminApi, type AdminUser } from '../../services/adminApi';

const msg = (e: unknown) => (e instanceof Error ? e.message : 'That did not work');

export default function AdminUsersScreen() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const q = useQuery({ queryKey: ['admin-users', page], queryFn: () => adminApi.users(page) });
  const change = useMutation({
    mutationFn: (u: AdminUser) => (u.active ? adminApi.suspend(u.id) : adminApi.reactivate(u.id)),
    onSuccess: () => {
      setTarget(null);
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
  const data = q.data;

  return (
    <RequireAdmin>
      <Stack.Screen options={{ headerShown: true, title: 'Users', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Text style={styles.muted}>Suspending an account blocks that person from every request immediately.</Text>
        {q.isLoading ? <LoadingState /> : null}
        {q.isError ? <ErrorState message={msg(q.error)} onRetry={() => void q.refetch()} /> : null}
        {data && data.content.length === 0 ? <EmptyState title="No users" /> : null}
        {data?.content.map((u) => (
          <Card key={u.id}>
            <Text style={styles.h}>{u.fullName}</Text>
            <Text style={styles.muted}>{u.email} · {u.role === 'ADMIN' ? 'Administrator' : 'User'}</Text>
            <Text style={[styles.status, { color: u.active ? '#1f7a1e' : '#c62828' }]} accessibilityLabel={u.active ? 'Status: active' : 'Status: suspended'}>{u.active ? '✓ Active' : '✕ Suspended'}</Text>
            {u.id === me?.id ? <Text style={styles.muted}>This is you</Text> : (
              <Button label={u.active ? 'Suspend' : 'Reactivate'} variant={u.active ? 'danger' : 'secondary'} onPress={() => setTarget(u)} style={{ marginTop: spacing[2] }} />
            )}
          </Card>
        ))}
        {data ? (
          <View style={styles.pager}>
            <Button label="Previous" variant="ghost" disabled={page === 0} onPress={() => setPage(page - 1)} />
            <Button label="Next" variant="ghost" disabled={(data.number + 1) * data.size >= data.totalElements} onPress={() => setPage(page + 1)} />
          </View>
        ) : null}
        {change.isError ? <Text style={styles.error} accessibilityRole="alert">{msg(change.error)}</Text> : null}
      </ScrollView>

      <ConfirmDialog
        visible={target !== null}
        title={target?.active ? 'Suspend this account?' : 'Reactivate this account?'}
        message={target ? `${target.fullName} (${target.email}). ${target.active ? 'They will be unable to use PULA until reactivated.' : 'They will be able to use PULA again.'}` : ''}
        confirmLabel={target?.active ? 'Suspend' : 'Reactivate'}
        destructive={Boolean(target?.active)}
        onConfirm={() => target && change.mutate(target)}
        onCancel={() => setTarget(null)}
      />
    </RequireAdmin>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: spacing[16] },
  h: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: '#6b6b69' },
  status: { fontSize: fontSize.sm, fontWeight: '700', marginTop: spacing[1] },
  pager: { flexDirection: 'row', justifyContent: 'space-between' },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
});
