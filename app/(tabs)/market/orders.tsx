import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Badge, Card } from '../../../components/Card';
import { MoneyDisplay } from '../../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, spacing } from '../../../constants/theme';
import { StatusPill } from '../../../components/StatusPill';
import { orderStatusLabel } from '../../../lib/statusLabels';
import { SkeletonList } from '../../../components/Skeleton';
import { marketApi } from '../../../services/marketApi';

export default function OrdersScreen() {
  const { justPlaced } = useLocalSearchParams<{ justPlaced?: string }>();
  const query = useQuery({ queryKey: ['orders-mine'], queryFn: () => marketApi.myOrders() });

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'My Orders', headerStyle: { backgroundColor: colors.paper } }} />

      {justPlaced ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText} accessibilityRole="alert">Order placed. The payment is a demo record: no real money moved and the seller was not actually paid.</Text>
        </View>
      ) : null}

      {query.isLoading ? (
        <View style={{ padding: spacing[5] }}><SkeletonList rows={3} label="Loading orders" /></View>
      ) : query.isError ? (
        <ErrorState message="We couldn't load your orders." onRetry={query.refetch} error={query.error} />
      ) : (query.data?.content ?? []).length === 0 ? (
        <EmptyState title="No orders yet" description="Items you buy from PULA Market will show up here." actionLabel="Go to Market" onAction={() => router.push('/(tabs)/market')} />
      ) : (
        <FlatList
          data={query.data!.content}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: spacing[5], gap: spacing[3] }}
          renderItem={({ item }) => {
            return (
              <Pressable onPress={() => router.push(`/order/${item.id}`)} accessibilityRole="button" accessibilityLabel={`Order from ${item.businessName}, ${orderStatusLabel(item.status).label}`}>
                <Card>
                  <View style={styles.row}>
                    <Text style={styles.business} numberOfLines={1}>
                      {item.businessName}
                    </Text>
                    <StatusPill status={orderStatusLabel(item.status)} />
                  </View>
                  <Text style={styles.itemsSummary} numberOfLines={2}>
                    {item.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                  </Text>
                  <View style={styles.row}>
                    <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                    <MoneyDisplay amount={item.total} currency={item.currency} size="md" />
                  </View>
                </Card>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  banner: {
    backgroundColor: colors.successSoft,
    padding: spacing[3],
    margin: spacing[5],
    marginBottom: 0,
    borderRadius: 10,
  },
  bannerText: {
    color: colors.successStrong,
    fontWeight: '600',
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  business: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  itemsSummary: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[2],
    marginBottom: spacing[2],
  },
  date: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
});
