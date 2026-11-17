import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Badge, Card, PageHeader } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { FoodOfferCard } from '../../../components/food/FoodOfferCard';
import { useFoodLocation } from '../../../components/food/useFoodLocation';
import { formatMoney } from '../../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { resolveImageUrl } from '../../../lib/imageUrl';
import { foodApi, type FoodFilters } from '../../../services/foodApi';
import { marketApi } from '../../../services/marketApi';
import { MATCH_LEVEL_LABELS, ratingLabel, type FoodOffer, type FoodSort, type FulfilmentFilter, type RestaurantSummary } from '../../../types/food';

// Quick searches fill the search box; they are not restaurants or brands.
const QUICK = ['Kota', 'Chicken', 'Beef and pap', 'Burger', 'Breakfast', 'Traditional meals', 'Chips'];

type Tab = 'meals' | 'restaurants';

export default function FoodScreen() {
  const queryClient = useQueryClient();
  const loc = useFoodLocation();
  const [tab, setTab] = useState<Tab>('meals');
  const [q, setQ] = useState('');
  const [area, setArea] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [fulfilment, setFulfilment] = useState<'' | FulfilmentFilter>('');
  const [minRating, setMinRating] = useState('');
  const [sort, setSort] = useState<FoodSort>('RELEVANCE');
  // Typed filters apply when the customer taps Search, not on every keystroke.
  const [applied, setApplied] = useState<FoodFilters>({});
  const [addingId, setAddingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const filters: FoodFilters = useMemo(
    () => ({ ...applied, lat: loc.location?.lat, lng: loc.location?.lng, sort: sort === 'RELEVANCE' && tab === 'restaurants' ? '' : sort, size: 30 }),
    [applied, loc.location, sort, tab],
  );

  const meals = useQuery({ queryKey: ['food-search', filters], queryFn: () => foodApi.search(filters), enabled: tab === 'meals' });
  const restaurants = useQuery({ queryKey: ['food-restaurants', filters], queryFn: () => foodApi.restaurants(filters), enabled: tab === 'restaurants' });

  const add = useMutation({
    mutationFn: (offer: FoodOffer) => marketApi.addToCart({ productId: offer.productId, quantity: 1 }),
    onMutate: (offer) => { setAddingId(offer.productId); setMessage(null); },
    onSuccess: (_c, offer) => { queryClient.invalidateQueries({ queryKey: ['cart'] }); setMessage(`${offer.name} added to your cart`); },
    onError: (e) => setMessage(e instanceof Error ? e.message : 'Could not add to cart'),
    onSettled: () => setAddingId(null),
  });

  function search() {
    setApplied({ q: q.trim(), area: area.trim(), maxPrice, fulfilment, minRating });
  }

  const groups = useMemo(() => {
    const offers = meals.data?.offers ?? [];
    if (!offers.some((o) => o.matchLevel)) return [{ key: 'all', title: '', offers }];
    const by = (l: FoodOffer['matchLevel']) => offers.filter((o) => o.matchLevel === l);
    return [
      { key: 'exact', title: MATCH_LEVEL_LABELS.EXACT_MATCH, offers: by('EXACT_MATCH') },
      { key: 'similar', title: MATCH_LEVEL_LABELS.SIMILAR_MEAL, offers: by('SIMILAR_MEAL') },
      { key: 'alt', title: MATCH_LEVEL_LABELS.ALTERNATIVE, offers: by('ALTERNATIVE') },
      { key: 'text', title: 'Other matches', offers: offers.filter((o) => !o.matchLevel) },
    ].filter((g) => g.offers.length > 0);
  }, [meals.data]);

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Food', headerStyle: { backgroundColor: colors.paper } }} />
      <PageHeader title="Find food you can trust" subtitle="Compare meals from restaurants, kasi kitchens and home cooks. We show the details; you choose." />

      <Card style={{ gap: spacing[3] }}>
        <Field label="Meal or restaurant" value={q} onChangeText={setQ} placeholder="beef stew and pap, kota…" />
        <Field label="Area" value={area} onChangeText={setArea} placeholder="e.g. Soweto" />
        {tab === 'meals' ? <Field label="Max price (R)" value={maxPrice} onChangeText={setMaxPrice} keyboardType="numeric" /> : null}
        <Chips
          label="Get it by"
          value={fulfilment}
          options={[['', 'Any'], ['COLLECTION', 'Collection'], ['DELIVERY', 'PULA delivery']]}
          onChange={(v) => setFulfilment(v as '' | FulfilmentFilter)}
        />
        <Chips label="Min rating" value={minRating} options={[['', 'Any'], ['3', '3+'], ['4', '4+'], ['4.5', '4.5+']]} onChange={setMinRating} />
        <Chips
          label="Sort by"
          value={sort}
          options={[['RELEVANCE', tab === 'meals' ? 'Closest match' : 'Name'], ...(loc.location ? ([['DISTANCE', 'Distance']] as [string, string][]) : []),
            ...(tab === 'meals' ? ([['PRICE', 'Price']] as [string, string][]) : []), ['RATING', 'Rating']]}
          onChange={(v) => setSort(v as FoodSort)}
        />
        <View style={styles.chipRow}>
          {QUICK.map((s) => (
            <Pressable accessibilityRole="button" key={s} style={[styles.chip, q.toLowerCase() === s.toLowerCase() && styles.chipOn]} onPress={() => { setQ(s); setTab('meals'); }}>
              <Text style={styles.chipText}>{s}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Search" onPress={search} fullWidth />
        {loc.available ? (
          loc.location ? (
            <Button label="Stop using my location" onPress={loc.clear} variant="ghost" />
          ) : (
            <Button label="Use my location" onPress={loc.request} variant="secondary" loading={loc.locating} />
          )
        ) : (
          <Text style={styles.muted}>Type an area such as Soweto to search near you. PULA never shares your location with restaurants.</Text>
        )}
      </Card>

      <View style={styles.tabs}>
        {(['meals', 'restaurants'] as Tab[]).map((t) => (
          <Pressable key={t} style={[styles.tab, tab === t && styles.tabOn]} onPress={() => setTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
            <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{t === 'meals' ? 'Meals' : 'Restaurants'}</Text>
          </Pressable>
        ))}
      </View>

      {message ? <Text style={styles.message}>{message}</Text> : null}

      {tab === 'meals' ? (
        meals.isLoading ? <LoadingState label="Finding meals…" /> :
        meals.isError ? <ErrorState message="Search failed." onRetry={meals.refetch} error={meals.error} /> :
        meals.data ? (
          <View style={{ gap: spacing[3] }}>
            {meals.data.interpretedAs.length > 0 ? (
              <Text style={styles.note}>We read that as: {meals.data.interpretedAs.join(', ')}. Meals are grouped by how closely they match.</Text>
            ) : null}
            {meals.data.excludedForUnknownDistance > 0 ? (
              <Text style={styles.note}>{meals.data.excludedForUnknownDistance} result(s) left out because the restaurant hasn't shared its location.</Text>
            ) : null}
            {meals.data.offers.length === 0 ? (
              <EmptyState title="No meals found" description="Try another meal, a higher price or a different area." />
            ) : (
              groups.map((g) => (
                <View key={g.key}>
                  {g.title ? <Text style={styles.groupTitle}>{g.title} ({g.offers.length})</Text> : null}
                  {g.offers.map((o) => (
                    <FoodOfferCard key={`${o.productId}-${o.branchId ?? 'main'}`} offer={o} onAdd={(x) => add.mutate(x)} adding={addingId === o.productId} />
                  ))}
                </View>
              ))
            )}
            {meals.data.total > meals.data.offers.length ? (
              <Text style={styles.muted}>Showing {meals.data.offers.length} of {meals.data.total}. Narrow your search to see more.</Text>
            ) : null}
          </View>
        ) : null
      ) : restaurants.isLoading ? <LoadingState label="Finding restaurants…" /> :
        restaurants.isError ? <ErrorState message="Search failed." onRetry={restaurants.refetch} error={restaurants.error} /> :
        restaurants.data ? (
          restaurants.data.restaurants.length === 0 ? (
            <EmptyState title="No restaurants found" description="Try a different area or clear the filters." />
          ) : (
            restaurants.data.restaurants.map((r) => <RestaurantCard key={r.id} r={r} />)
          )
        ) : null}
    </ScrollView>
  );
}

function RestaurantCard({ r }: { r: RestaurantSummary }) {
  const [logoFailed, setLogoFailed] = React.useState(false);

  return (
    <Pressable onPress={() => router.push(`/restaurant/${r.id}`)} accessibilityRole="button">
      <Card style={{ marginBottom: spacing[3], gap: spacing[2] }}>
        <View style={styles.restaurantCardHeader}>
          {r.logoUrl && !logoFailed ? (
            <Image
              source={{ uri: resolveImageUrl(r.logoUrl) }}
              style={styles.restaurantLogo}
              resizeMode="cover"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <View style={[styles.restaurantLogo, styles.restaurantLogoPlaceholder]}>
              <Text style={styles.restaurantLogoInitial}>
                {r.name.slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.restaurantHeading}>
            <View style={styles.rowBetween}>
              <Text style={styles.name}>{r.name}</Text>
              {!r.open ? <Badge label={r.closedReason ?? 'Closed'} fg={colors.dangerStrong} bg={colors.dangerSoft} /> : null}
            </View>
              </View>
        </View>
        {r.description ? <Text style={styles.muted}>{r.description}</Text> : null}
        {r.area ? <Text style={styles.fact}>{r.area}{r.branchCount > 1 ? ` · ${r.branchCount} branches` : ''}</Text> : null}
        <Text style={styles.fact}>{ratingLabel(0, 0, r.rating, r.ratingCount)}</Text>
        <Text style={styles.fact}>
          {[r.collectionAvailable ? 'Collection' : null,
            r.deliveryAvailable ? `PULA delivery from ${r.deliveryFeeFrom != null ? formatMoney(r.deliveryFeeFrom, 'ZAR') : '—'}` : null]
            .filter(Boolean).join(' · ') || 'Ask the restaurant'}
        </Text>
        {r.minimumOrder != null ? <Text style={styles.muted}>Minimum order {formatMoney(r.minimumOrder, 'ZAR')}</Text> : null}
        {r.nearestDistanceKm != null ? <Text style={styles.muted}>{r.nearestDistanceKm} km away</Text> : null}
      </Card>
    </Pressable>
  );
}

function Field({ label, ...input }: { label: string; value: string; onChangeText: (v: string) => void; placeholder?: string; keyboardType?: 'numeric' }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} placeholderTextColor={colors.muted2} {...input} />
    </View>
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
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { paddingVertical: spacing[3], paddingHorizontal: spacing[4], borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.gold },
  tabText: { fontSize: fontSize.base, fontWeight: '600', color: colors.muted },
  tabTextOn: { color: colors.ink },
  note: { fontSize: fontSize.sm, color: colors.ink, backgroundColor: colors.infoSoft, padding: spacing[3], borderRadius: radius.md },
  message: { fontSize: fontSize.sm, color: colors.successStrong },
  groupTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[2] },
  name: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, flex: 1 },
  fact: { fontSize: fontSize.sm, color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  restaurantCardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  restaurantLogo: { width: 68, height: 68, borderRadius: radius.md, backgroundColor: colors.card },
  restaurantLogoPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  restaurantLogoInitial: { fontSize: fontSize.xl, fontWeight: '700', color: colors.ink },
  restaurantHeading: { flex: 1, gap: spacing[1] },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[2] },
});
