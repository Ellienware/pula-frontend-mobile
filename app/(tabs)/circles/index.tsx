import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/Button';
import { Card, PageHeader } from '../../../components/Card';
import { Icon, type IconName } from '../../../components/Icon';
import { CircleCard } from '../../../components/ListCards';
import { SectionHeader } from '../../../components/SectionHeader';
import { SkeletonList } from '../../../components/Skeleton';
import { EmptyState, ErrorState } from '../../../components/States';
import { colors, fontSize, radius, spacing, touch } from '../../../constants/theme';
import { emptySavingsMessage, filterSavings, SAVINGS_FILTERS, type SavingsFilter } from '../../../lib/savingsFilter';
import { circleApi } from '../../../services/circleApi';

const TILES: { icon: IconName; title: string; hint: string; href: string }[] = [
  { icon: 'users', title: 'Circles', hint: 'Save towards goals', href: '/(tabs)/circles/create' },
  { icon: 'savings', title: 'Stokvels', hint: 'Find or start one', href: '/stokvel/discover' },
  { icon: 'market', title: 'Save-to-Buy', hint: 'Save for an item', href: '/save-to-buy' },
  { icon: 'sprout', title: 'PULA Future', hint: 'Plan and learn', href: '/future' },
];

/**
 * Savings: everything about putting money aside. Circles and stokvels (stokvels are circles of type STOKVEL), Save-to-Buy,
 * and PULA Future planning. Contributions are demo records: PULA does not hold a group's real money.
 */
export default function SavingsScreen() {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<SavingsFilter>('ALL');
  const query = useQuery({ queryKey: ['circles'], queryFn: circleApi.list });
  const shown = useMemo(() => filterSavings(query.data, filter), [query.data, filter]);
  const empty = emptySavingsMessage(filter);

  const header = (
    <View>
      <Card sunken style={{ marginBottom: spacing[3] }}>
        <Text style={styles.noteTitle}>Demo records</Text>
        <Text style={styles.noteBody}>Contributions and payouts shown here are simulated. PULA doesn't hold your group's real money.</Text>
      </Card>

      <View style={styles.tiles}>
        {TILES.map((t) => (
          <Pressable key={t.title} onPress={() => router.push(t.href as never)} accessibilityRole="button" accessibilityLabel={`${t.title}. ${t.hint}`} style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
            <Icon name={t.icon} size={24} color={colors.textGreen} />
            <Text style={styles.tileTitle}>{t.title}</Text>
            <Text style={styles.tileHint}>{t.hint}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.actions}>
        <Button label="New circle" icon={<Icon name="plus" size={18} color={colors.onPrimary} />} onPress={() => router.push('/(tabs)/circles/create')} style={{ flex: 1 }} />
        <Button label="New stokvel" variant="secondary" onPress={() => router.push('/stokvel/create')} style={{ flex: 1 }} />
      </View>

      <SectionHeader title="Your groups" />
      <View style={styles.chips} accessibilityRole="tablist">
        {SAVINGS_FILTERS.map((f) => {
          const on = filter === f.value;
          return (
            <Pressable key={f.value} onPress={() => setFilter(f.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{on ? '✓ ' : ''}{f.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <View style={styles.headerWrap}>
        <PageHeader title="Savings" subtitle="Save with your circle, your stokvel, or for something you want" />
      </View>

      {query.isError ? (
        <ErrorState message="We couldn't load your savings groups." onRetry={query.refetch} error={query.error} />
      ) : (
        <FlatList
          data={query.isLoading ? [] : shown}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} />}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View style={{ height: spacing[3] }} />}
          renderItem={({ item }) => <CircleCard circle={item} onPress={() => router.push(item.type === 'STOKVEL' ? `/stokvel/${item.id}` : `/circle/${item.id}`)} />}
          ListEmptyComponent={
            query.isLoading ? (
              <SkeletonList rows={3} label="Loading your savings groups" />
            ) : (
              <EmptyState
                title={empty.title}
                description={empty.description}
                actionLabel={filter === 'STOKVELS' ? 'Discover stokvels' : 'Create a circle'}
                onAction={() => router.push(filter === 'STOKVELS' ? '/stokvel/discover' : '/(tabs)/circles/create')}
              />
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  headerWrap: { paddingHorizontal: spacing[5], paddingTop: spacing[4] },
  listContent: { paddingHorizontal: spacing[5], paddingBottom: spacing[16] },
  noteTitle: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  noteBody: { fontSize: fontSize.sm, color: colors.ink, marginTop: 2, lineHeight: 20 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  tile: { width: '48%', flexGrow: 1, minHeight: touch.min + 40, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: spacing[3], gap: 2 },
  tilePressed: { backgroundColor: colors.cardSunken },
  tileTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, marginTop: spacing[1] },
  tileHint: { fontSize: fontSize.sm, color: colors.muted },
  actions: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[4] },
  chips: { flexDirection: 'row', gap: spacing[2], marginBottom: spacing[3] },
  chip: { minHeight: 36, paddingHorizontal: spacing[4], justifyContent: 'center', borderRadius: radius.full, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.card },
  chipOn: { borderColor: colors.textGreen, backgroundColor: colors.goldSoft },
  chipText: { fontSize: fontSize.sm, color: colors.ink, fontWeight: '600' },
  chipTextOn: { color: colors.textGreen, fontWeight: '700' },
});
