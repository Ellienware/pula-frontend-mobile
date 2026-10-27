import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { branchApi } from '../../services/branchApi';
import { marketApi } from '../../services/marketApi';
import { BRANCH_PERMISSION_LABELS, type Branch, type BranchStaff } from '../../types/branch';

interface BranchTeam { branch: Branch; staff: BranchStaff[] | null; denied: boolean }

/**
 * Everyone who works across your branches. Staff exist at branch level only; this is a read-only overview. Adding people and
 * changing permissions stay on each branch, where the server checks every change.
 */
export default function TeamScreen() {
  const q = useQuery({
    queryKey: ['business-team'],
    queryFn: async (): Promise<BranchTeam[]> => {
      const business = await marketApi.myBusiness();
      const branches = await branchApi.list(business.id);
      return Promise.all(
        branches.map(async (branch): Promise<BranchTeam> => {
          try {
            return { branch, staff: await branchApi.staff(business.id, branch.id), denied: false };
          } catch {
            // Staff lists are only for people allowed to manage that branch. A refusal is expected, not an error.
            return { branch, staff: null, denied: true };
          }
        }),
      );
    },
  });

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Team', headerStyle: { backgroundColor: colors.paper } }} />
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} />}>
        <Text style={styles.muted}>People across the branches of your business.</Text>
        {q.isLoading ? <LoadingState /> : null}
        {q.isError ? <ErrorState message="We couldn't load your team." onRetry={() => void q.refetch()} /> : null}
        {q.data && q.data.length === 0 ? <EmptyState title="No branches yet" description="Add a branch first, then assign managers and staff to it." actionLabel="Add a branch" onAction={() => router.push('/seller/branches')} /> : null}
        {q.data?.map(({ branch, staff, denied }) => (
          <Card key={branch.id}>
            <Text style={styles.h} accessibilityRole="header">{branch.name}</Text>
            {denied ? <Text style={styles.muted}>You don't have access to this branch's team.</Text>
              : staff && staff.length === 0 ? <Text style={styles.muted}>No one is assigned yet. The business owner can manage this branch.</Text>
              : staff?.map((m) => (
                <Text key={m.userId} style={styles.body}>
                  {m.fullName} · {m.role === 'MANAGER' ? 'Manager' : 'Staff'} · {m.permissions.length === 0 ? 'View only' : m.permissions.map((p) => BRANCH_PERMISSION_LABELS[p]).join(', ')}
                </Text>
              ))}
            <Button label="Open branch" variant="ghost" onPress={() => router.push(`/seller/branches/${branch.businessId}/${branch.id}`)} />
          </Card>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  content: { padding: spacing[5], gap: spacing[3], paddingBottom: spacing[16] },
  h: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: '#6b6b69' },
  body: { fontSize: fontSize.sm, color: colors.ink, marginTop: spacing[1] },
});
