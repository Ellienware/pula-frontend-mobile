import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, PageHeader } from '../../../components/Card';
import { FoodOfferCard } from '../../../components/food/FoodOfferCard';
import { useFoodLocation } from '../../../components/food/useFoodLocation';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { foodApi, type FoodFilters } from '../../../services/foodApi';
import { marketApi } from '../../../services/marketApi';
import type { FoodOffer, FoodSort, FulfilmentFilter } from '../../../types/food';

/**
 * One meal compared across restaurants, grouped by how closely each matches. There is no
 * automatic "winner": the sort is the customer's own choice and every card lists the differences
 * (portion, sides, delivery, preparation time, reviews) so they can decide.
 */
export default function FoodCompareScreen() {
  const { canonicalId, productId } = useLocalSearchParams<{ canonicalId?: string; productId?: string }>();
  const queryClient = useQueryClient();
  const loc = useFoodLocation();
  const [fulfilment, setFulfilment] = useState<'' | FulfilmentFilter>('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<FoodSort>('PRICE');
  const [addingId, setAddingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const filters: FoodFilters = { fulfilment, maxPrice, sort, lat: loc.location?.lat, lng: loc.location?.lng };
  const query = useQuery({
    queryKey: ['food-compare', canonicalId ?? productId, filters],
    queryFn: () => (canonicalId ? foodApi.compareCanonical(canonicalId, filters) : foodApi.compareItem(productId as string, filters)),
    enabled: !!(canonicalId || productId),
  });

  const add = useMutation({
    mutationFn: (o: FoodOffer) => marketApi.addToCart({ productId: o.productId, quantity: 1 }),
    onMutate: (o) => { setAddingId(o.productId); setMessage(null); },
    onSuccess: (_c, o) => { queryClient.invalidateQueries({ queryKey: ['cart'] }); setMessage(`${o.name} added to your cart`); },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Could not add to cart'),
    onSettled: () => setAddingId(null),
  });

  const data = query.data;
  const sections = data
    ? [
        { title: 'Exact matches', blurb: 'Same dish, protein, starch, sides and portion.', offers: data.exactMatches },
        { title: 'Similar meals', blurb: 'Close, but something differs. The differences are listed on each card.', offers: data.similarMeals },
        { title: 'Alternatives', blurb: 'A different style of dish with the same protein, or a different starch. Not the same meal.', offers: data.alternatives },
      ]
    : [];

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Compare', headerStyle: { backgroundColor: colors.paper } }} />
      <PageHeader title={data?.referenceName ?? 'Compare meals'} />

      <Card style={{ gap: spacing[3] }}>
        <Chips label="Get it by" value={fulfilment} options={[['', 'Any'], ['COLLECTION', 'Collection'], ['DELIVERY', 'PULA delivery']]} onChange={(v) => setFulfilment(v as '' | FulfilmentFilter)} />
        <View style={{ gap: 4 }}>
          <Text style={styles.label}>Max price (R)</Text>
          <TextInput accessibilityLabel="Maximum price in rand" style={styles.input} value={maxPrice} onChangeText={setMaxPrice} keyboardType="numeric" placeholderTextColor={colors.muted2} />
        </View>
        <Chips label="Sort by" value={sort}
          options={[['PRICE', 'Price'], ...(loc.location ? ([['DISTANCE', 'Distance']] as [string, string][]) : []), ['RATING', 'Rating'], ['NAME', 'Name']]}
          onChange={(v) => setSort(v as FoodSort)} />
      </Card>

      {data ? <Text style={styles.note}>{data.note}</Text> : null}
      {data && data.excludedForUnknownDistance > 0 ? (
        <Text style={styles.note}>{data.excludedForUnknownDistance} result(s) left out because their location isn't shared.</Text>
      ) : null}
      {message ? <Text style={styles.message}>{message}</Text> : null}

      {query.isLoading ? <LoadingState label="Comparing…" /> : query.isError ? (
        <ErrorState message="We couldn't load the comparison." onRetry={query.refetch} error={query.error} />
      ) : data && sections.every((s) => s.offers.length === 0) ? (
        <EmptyState title="Nothing to compare right now" description="No available restaurants match this meal yet. Try removing a filter." />
      ) : (
        sections.filter((s) => s.offers.length > 0).map((s) => (
          <View key={s.title}>
            <Text style={styles.groupTitle}>{s.title} ({s.offers.length})</Text>
            <Text style={styles.muted}>{s.blurb}</Text>
            <View style={{ marginTop: spacing[3] }}>
              {s.offers.map((o) => (
                <FoodOfferCard key={`${o.productId}-${o.branchId ?? 'main'}`} offer={o} showCompare={false} onAdd={(x) => add.mutate(x)} adding={addingId === o.productId} />
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function Chips({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map(([v, text]) => (
          <Pressable key={v || 'any'} style={[styles.chip, value === v && styles.chipOn]} onPress={() => onChange(v)} accessibilityRole="button" accessibilityState={{ selected: value === v }}>
            <Text style={styles.chipText}>{text}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[4] },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing[3], paddingVertical: spacing[2], fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: 6, backgroundColor: colors.card },
  chipOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  chipText: { fontSize: fontSize.sm, color: colors.ink },
  note: { fontSize: fontSize.sm, color: colors.ink, backgroundColor: colors.infoSoft, padding: spacing[3], borderRadius: radius.md },
  message: { fontSize: fontSize.sm, color: colors.successStrong },
  groupTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
});
