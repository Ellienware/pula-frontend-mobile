import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../components/Card';
import { ProductCard } from '../../components/ListCards';
import { formatMoney } from '../../components/MoneyDisplay';
import { StatCard } from '../../components/ProgressBar';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, spacing } from '../../constants/theme';
import { marketApi } from '../../services/marketApi';

export default function SellerDashboardScreen() {
  const query = useQuery({ queryKey: ['seller-dashboard'], queryFn: marketApi.sellerDashboard });

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Dashboard', headerStyle: { backgroundColor: colors.paper } }} />

      {query.isLoading ? (
        <LoadingState label="Loading your dashboard…" />
      ) : query.isError || !query.data ? (
        <ErrorState message="We couldn't load your dashboard." onRetry={query.refetch} error={query.error} />
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <Card style={{ marginBottom: spacing[4] }}>
            <Text style={styles.sectionLabel}>Total sales</Text>
            <Text style={styles.totalSales}>{formatMoney(query.data.totalSales, query.data.currency)}</Text>
          </Card>

          <View style={styles.statsRow}>
            <StatCard label="Today" value={formatMoney(query.data.todaySales, query.data.currency)} />
            <StatCard label="This week" value={formatMoney(query.data.weekSales, query.data.currency)} />
          </View>
          <View style={[styles.statsRow, { marginTop: spacing[3] }]}>
            <StatCard label="This month" value={formatMoney(query.data.monthSales, query.data.currency)} />
            <StatCard label="Total orders" value={String(query.data.totalOrders)} />
          </View>

          <Text style={styles.sectionTitle}>Order status</Text>
          <View style={styles.statsRow}>
            <StatCard label="Pending" value={String(query.data.pendingOrders)} />
            <StatCard label="Completed" value={String(query.data.completedOrders)} />
            <StatCard label="Cancelled" value={String(query.data.cancelledOrders)} />
          </View>
          <View style={[styles.statsRow, { marginTop: spacing[3] }]}>
            <StatCard label="Unique customers" value={String(query.data.uniqueCustomers)} />
          </View>

          {query.data.deliveryStats.requested > 0 ? (
            <>
              <Text style={styles.sectionTitle}>PULA Ride deliveries</Text>
              <View style={styles.statsRow}>
                <StatCard label="Requested" value={String(query.data.deliveryStats.requested)} />
                <StatCard label="Delivered" value={String(query.data.deliveryStats.delivered)} />
                <StatCard label="Cancelled" value={String(query.data.deliveryStats.cancelled)} />
              </View>
            </>
          ) : null}

          {query.data.topProducts.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Top products</Text>
              <View style={styles.productsGrid}>
                {query.data.topProducts.map((p) => (
                  <ProductCard key={p.id} product={p} onPress={() => router.push(`/product/${p.id}`)} />
                ))}
              </View>
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  sectionLabel: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: spacing[2],
  },
  totalSales: {
    fontSize: fontSize['2xl'],
    fontWeight: '800',
    color: colors.ink,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    marginTop: spacing[6],
    marginBottom: spacing[3],
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
  },
});
