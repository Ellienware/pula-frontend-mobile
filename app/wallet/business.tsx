import { useQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ErrorState, LoadingState } from '../../components/States';
import { SimulatedBanner } from '../../components/wallet/shared';
import { colors, fontSize, spacing } from '../../constants/theme';
import { roleDescription } from '../../lib/walletLogic';
import { businessApi } from '../../services/walletApi';

/** Business wallets the signed-in user owns or has been given access to. Everything here is simulated demo funds. */
export default function BusinessWallets() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['wallet', 'business-list'], queryFn: businessApi.list });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Business wallets', headerStyle: { backgroundColor: colors.paper } }} />
      <SimulatedBanner compact />
      {q.isLoading ? <LoadingState /> : q.isError || !q.data ? <ErrorState message="Could not load business wallets." onRetry={() => q.refetch()} />
        : q.data.length === 0 ? (
          <Card><Text style={styles.hint}>You do not own or belong to a business wallet. Business owners get one automatically; owners can also give you access.</Text></Card>
        ) : q.data.map((b) => (
          <Card key={b.walletId}>
            <Text style={styles.title}>{b.businessName}</Text>
            <Text style={styles.hint}>{roleDescription(b.role)}</Text>
            <Text selectable style={styles.hint}>{b.walletId}</Text>
            <Button label="Open wallet" onPress={() => router.push({ pathname: '/wallet', params: { wallet: b.walletId } })} />
          </Card>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[3] },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  hint: { color: colors.muted, fontSize: fontSize.sm, marginVertical: spacing[1] },
});
