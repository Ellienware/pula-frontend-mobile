import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PageHeader } from '../../../components/Card';
import { BranchesPanel, SettingsPanel } from '../../../components/food/BranchesAndSettings';
import { ExtrasManager } from '../../../components/food/ExtrasManager';
import { KitchenQueue } from '../../../components/food/KitchenQueue';
import { MenuManager } from '../../../components/food/MenuManager';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, spacing } from '../../../constants/theme';
import { marketApi } from '../../../services/marketApi';
import { isFoodBusinessType } from '../../../types/enums';

type Tab = 'orders' | 'menu' | 'extras' | 'branches' | 'settings';
const TABS: { id: Tab; label: string }[] = [
  { id: 'orders', label: 'Kitchen' }, { id: 'menu', label: 'Menu' }, { id: 'extras', label: 'Extras' },
  { id: 'branches', label: 'Branches' }, { id: 'settings', label: 'Settings' },
];

/** Restaurant tools. Reached from the seller screen; only food businesses can use it. */
export default function SellerFoodScreen() {
  const business = useQuery({ queryKey: ['my-business'], queryFn: () => marketApi.myBusiness() });
  const [tab, setTab] = useState<Tab>('orders');

  if (business.isLoading) return <LoadingState label="Loading your business…" />;
  if (business.isError || !business.data) return <ErrorState message="We couldn't load your business." onRetry={business.refetch} error={business.error} />;
  const b = business.data;

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'Kitchen & Menu', headerStyle: { backgroundColor: colors.paper } }} />
      {!isFoodBusinessType(b.businessType) ? (
        <EmptyState title="This is for food businesses"
          description="Change your business type to Restaurant, Home Kitchen, Café or another food type in your seller settings to use menus."
          actionLabel="Go to seller settings" onAction={() => router.push('/seller')} />
      ) : (
        <>
          <View style={{ padding: spacing[5], paddingBottom: 0 }}>
            <PageHeader title={b.name} subtitle="Menu, orders and delivery for your kitchen." />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar} contentContainerStyle={{ paddingHorizontal: spacing[5] }}>
            {TABS.map((t) => (
              <Pressable key={t.id} style={[styles.tab, tab === t.id && styles.tabOn]} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.id }}>
                <Text style={[styles.tabText, tab === t.id && styles.tabTextOn]}>{t.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView contentContainerStyle={{ padding: spacing[5], paddingBottom: spacing[16] }} keyboardShouldPersistTaps="handled">
            {tab === 'orders' ? <KitchenQueue /> : null}
            {tab === 'menu' ? <MenuManager businessId={b.id} /> : null}
            {tab === 'extras' ? <ExtrasManager /> : null}
            {tab === 'branches' ? <BranchesPanel /> : null}
            {tab === 'settings' ? <SettingsPanel /> : null}
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  tabBar: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { paddingVertical: spacing[3], paddingHorizontal: spacing[4], borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.gold },
  tabText: { fontSize: fontSize.base, fontWeight: '600', color: colors.muted },
  tabTextOn: { color: colors.ink },
});
