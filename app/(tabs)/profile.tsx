import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { Avatar, Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ListRow } from '../../components/ListRow';
import { SectionHeader } from '../../components/SectionHeader';
import { Skeleton } from '../../components/Skeleton';
import { colors, fontSize, spacing } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../lib/apiClient';
import { showAdminEntry, workspaceEntry } from '../../lib/workspaceEntry';
import { notificationApi } from '../../services/assistantApi';
import { branchApi } from '../../services/branchApi';
import { marketApi } from '../../services/marketApi';

/**
 * My PULA: the account hub. Everything account-level lives here so the five tabs stay uncluttered:
 * notifications, wallet and payment records, Money Confidence, PULA Future, business workspace (only if you have one),
 * help and settings, and administration (only for administrators).
 */
export default function MyPulaScreen() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { user, logout } = useAuth();
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const unread = useQuery({ queryKey: ['notifications-unread'], queryFn: notificationApi.unreadCount, retry: false });
  // "No business" is a 404, which is a normal answer here, not an error.
  const business = useQuery({
    queryKey: ['my-business-exists'],
    retry: false,
    queryFn: async (): Promise<boolean> => {
      try {
        await marketApi.myBusiness();
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return false;
        throw e;
      }
    },
  });
  const assignments = useQuery({ queryKey: ['my-branch-assignments'], queryFn: branchApi.myAssignments, retry: false });

  const entry = workspaceEntry({
    hasBusiness: business.data ?? null,
    assignmentCount: assignments.data ? assignments.data.length : null,
  });
  const lookingUpBusiness = business.isPending || assignments.isPending;
  const unreadCount = unread.data?.unread ?? 0;

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    void qc.invalidateQueries({ queryKey: ['my-business-exists'] });
    void qc.invalidateQueries({ queryKey: ['my-branch-assignments'] });
  };

  const handleLogout = async () => {
    await logout();
    setConfirmingLogout(false);
    router.replace('/(auth)/login');
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing[4] }]}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}
    >
      <Text style={styles.title} accessibilityRole="header">My PULA</Text>

      <Card style={styles.profileCard}>
        <Avatar name={user?.fullName ?? '?'} size={56} />
        <View style={{ flex: 1, marginLeft: spacing[3] }}>
          <Text style={styles.name}>{user?.fullName}</Text>
          <Text style={styles.detail}>{user?.email}</Text>
          {user?.phoneNumber ? <Text style={styles.detail}>{user.phoneNumber}</Text> : null}
        </View>
      </Card>

      <Card sunken style={styles.demoCard}>
        <Text style={styles.demoTitle}>Demo money only</Text>
        <Text style={styles.demoBody}>PULA is not a bank. Payments, wallet balances, refunds and payouts are simulated, and nothing moves in a real account.</Text>
      </Card>

      <SectionHeader title="Notifications" />
      <ListRow
        icon="bell"
        title="Notifications"
        subtitle={unread.isError ? "Couldn't check for new ones" : unreadCount > 0 ? `${unreadCount} unread` : 'Everything you need to know'}
        badge={unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : null}
        onPress={() => router.push('/(tabs)/activity')}
      />

      <SectionHeader title="Money" />
      <View style={styles.list}>
        <ListRow icon="wallet" title="Wallet (demo)" subtitle="Balance and send/receive, all simulated" onPress={() => router.push('/wallet')} />
        <ListRow icon="file" title="Transactions" subtitle="Your payment records" onPress={() => router.push('/wallet/activity')} />
        <ListRow icon="refund" title="Refunds" subtitle="Where each refund stands" onPress={() => router.push('/refunds')} />
        <ListRow icon="receipt" title="Receipts and ride history" onPress={() => router.push('/ride/receipts')} />
        <ListRow icon="shield" title="Money Confidence" subtitle="Budget, spending and ScamShield" onPress={() => router.push('/(tabs)/money')} />
        <ListRow icon="sprout" title="PULA Future" subtitle="Planning and learning. Nothing here moves money." onPress={() => router.push('/future')} />
      </View>

      {/* <SectionHeader title="Business" />
      {lookingUpBusiness ? (
        <View accessible accessibilityLabel="Checking for a business workspace" style={styles.list}><Skeleton height={56} /></View>
      ) : entry === 'owner' ? (
        <View style={styles.list}>
          <ListRow icon="briefcase" title="Business workspace" subtitle="Orders, products, branches, team and reports" onPress={() => router.push('/seller')} />
          <ListRow icon="store" title="Offer services" subtitle="Manage the services your business provides" onPress={() => router.push('/services/provider' as never)} />
        </View>
      ) : entry === 'staff' ? (
        <ListRow icon="briefcase" title="Branch workspace" subtitle="The branches you work at" onPress={() => router.push('/seller/branches')} />
      ) : entry === 'start' ? (
        <ListRow icon="store" title="Start a business" subtitle="Sell on the Market or run a shop in PULA" onPress={() => router.push('/business/new')} />
      ) : (
        <ListRow icon="briefcase" title="Business workspace" unavailableReason="We couldn't check your business right now. Pull down to try again." />
      )} */}

      <SectionHeader title="Help and settings" />
      <View style={styles.list}>
        <ListRow icon="help" title="Help" subtitle="Questions, scam tips and contact" onPress={() => router.push('/help')} />
        <ListRow icon="info" title="How PULA works" onPress={() => router.push('/(auth)/welcome')} />
        <ListRow
          icon="bell"
          title="Push notifications"
          unavailableReason="Not available yet. You'll still see everything in Notifications."
        />
        {showAdminEntry(user?.role) ? <ListRow icon="admin" title="Administration" subtitle="Accounts and platform tools" onPress={() => router.push('/admin')} /> : null}
      </View>

      <Button label="Log out" onPress={() => setConfirmingLogout(true)} variant="ghost" style={{ marginTop: spacing[6] }} />

      <ConfirmDialog
        visible={confirmingLogout}
        title="Log out?"
        message="You'll need to log back in to access your circles, market, and ride history."
        confirmLabel="Log out"
        destructive
        onConfirm={handleLogout}
        onCancel={() => setConfirmingLogout(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { paddingHorizontal: spacing[5], paddingBottom: spacing[16] },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.ink, marginBottom: spacing[3] },
  profileCard: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  detail: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  demoCard: { marginTop: spacing[3] },
  demoTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  demoBody: { fontSize: fontSize.sm, color: colors.ink, marginTop: 2, lineHeight: 20 },
  list: { gap: spacing[2] },
});
