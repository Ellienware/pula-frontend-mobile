import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../../components/Icon';
import { ProductCard } from '../../../components/ListCards';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { marketApi } from '../../../services/marketApi';

/** The four Market sections. Each opens a real, existing screen; none is a placeholder. */
const SECTIONS: { key: string; icon: IconName; title: string; hint: string; href?: string }[] = [
  { key: 'shop', icon: 'market', title: 'Shop', hint: 'Products and sellers' },
  { key: 'food', icon: 'food', title: 'Food', hint: 'Order from restaurants', href: '/market/food' },

  { key: 'services', icon: 'users', title: 'Services', hint: 'Book local services', href: '/services' },
];

/**
 * PULA Market — Shop (Phase 5).
 * Uses /api/market/products (CAN_SELL_TO_CONSUMERS scoped) and
 * /api/market/categories for the dynamic pill row.
 * Businesses tab uses capability=CAN_SELL_TO_CONSUMERS filter.
 */
export default function MarketScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'products' | 'sellers'>('products');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showPriceFilter, setShowPriceFilter] = useState(false);

  const cartQuery = useQuery({ queryKey: ['cart'], queryFn: marketApi.cart, retry: false });
  const cartCount = (cartQuery.data?.items ?? []).reduce((n, i) => n + i.quantity, 0);

  // Dynamic categories from backend (consumer sellers only)
  const categoriesQuery = useQuery({
    queryKey: ['market-categories'],
    queryFn: () => marketApi.popularCategories(12),
    staleTime: 5 * 60 * 1000,
  });

  // Consumer-scoped product browse with infinite scroll
  const productsQuery = useInfiniteQuery({
    queryKey: ['consumer-products', search, category, maxPrice],
    queryFn: ({ pageParam = 0 }) =>
      marketApi.consumerProducts({
        q: search.trim() || undefined,
        category: category || undefined,
        maxPrice: maxPrice && !isNaN(Number(maxPrice)) ? Number(maxPrice) : undefined,
        page: pageParam,
        size: 12,
      }),
    getNextPageParam: (last, all) => (!last.last ? all.length : undefined),
    initialPageParam: 0,
  });

  // Sellers scoped to CAN_SELL_TO_CONSUMERS
  const sellersQuery = useInfiniteQuery({
    queryKey: ['consumer-sellers', category],
    queryFn: ({ pageParam = 0 }) =>
      marketApi.businesses({ category: category || undefined, capability: 'CAN_SELL_TO_CONSUMERS', page: pageParam, size: 12 }),
    getNextPageParam: (last, all) => (!last.last ? all.length : undefined),
    initialPageParam: 0,
    enabled: tab === 'sellers',
  });

  const allProducts = productsQuery.data?.pages.flatMap((p) => p.content) ?? [];
  const allSellers = sellersQuery.data?.pages.flatMap((p) => p.content) ?? [];
  const hasFilters = Boolean(search.trim() || category || maxPrice);

  function selectCategory(cat: string) {
    setCategory((prev) => (prev === cat ? '' : cat));
    setSearch('');
  }

  function clearFilters() {
    setSearch('');
    setCategory('');
    setMaxPrice('');
    setShowPriceFilter(false);
  }

  const dynamicCategories = categoriesQuery.data ?? [];

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.headerWrap}>
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">Market</Text>
          <Pressable
            onPress={() => router.push('/(tabs)/market/cart')}
            style={styles.cartBtn}
            accessibilityRole="button"
            accessibilityLabel={cartCount > 0 ? `Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}` : 'Cart, empty'}
          >
            <Icon name="cart" size={22} color={colors.ink} />
            {cartCount > 0 ? (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartCount > 9 ? '9+' : cartCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* Sections: Shop stays on this screen; the others open their own screens. */}
        <View style={styles.sections}>
          {SECTIONS.map((sec) => {
            const current = sec.key === 'shop';
            return (
              <Pressable
                key={sec.key}
                onPress={sec.href ? () => router.push(sec.href as never) : undefined}
                accessibilityRole="button"
                accessibilityState={{ selected: current }}
                accessibilityLabel={`${sec.title}. ${sec.hint}${current ? '. Current section' : ''}`}
                style={[styles.section, current && styles.sectionOn]}
              >
                <Icon name={sec.icon} size={22} color={current ? colors.textGreen : colors.ink} />
                <Text style={[styles.sectionTitle, current && styles.sectionTitleOn]}>{sec.title}</Text>
                <Text style={styles.sectionHint} numberOfLines={2}>{sec.hint}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.moreRow}>

          <Pressable onPress={() => router.push('/market/compare-basket')} style={styles.moreLink} accessibilityRole="button" accessibilityLabel="Compare basket prices"><Text style={styles.moreLinkText}>Compare prices</Text></Pressable>
          <Pressable onPress={() => router.push('/(tabs)/market/orders')} style={styles.moreLink} accessibilityRole="button" accessibilityLabel="My orders"><Text style={styles.moreLinkText}>My orders</Text></Pressable>
        </View>

        {/* Tab bar */}
        <View style={styles.tabBar}>
          {(['products', 'sellers'] as const).map((t) => (
            <Pressable accessibilityRole="button" key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === 'products' ? 'Products' : 'Sellers'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Search bar */}
        {tab === 'products' && (
          <View style={styles.searchRow}>
            <TextInput accessibilityLabel="Search products"
              style={[styles.search, { flex: 1 }]}
              value={search}
              onChangeText={setSearch}
              placeholder="Search products…"
              placeholderTextColor={colors.muted2}
              returnKeyType="search"
            />
            <Pressable accessibilityRole="button"
              onPress={() => setShowPriceFilter((v) => !v)}
              style={[styles.filterBtn, showPriceFilter && styles.filterBtnActive]}
            >
              <Icon name="settings" size={20} color={colors.ink} />
            </Pressable>
            {hasFilters && (
              <Pressable accessibilityRole="button" onPress={clearFilters} style={styles.clearBtn}>
                <Icon name="x" size={18} color={colors.ink} />
              </Pressable>
            )}
          </View>
        )}

        {/* Price filter */}
        {showPriceFilter && tab === 'products' && (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Max price: R</Text>
            <TextInput accessibilityLabel="Maximum price in rand"
              style={styles.priceInput}
              value={maxPrice}
              onChangeText={setMaxPrice}
              placeholder="e.g. 200"
              placeholderTextColor={colors.muted2}
              keyboardType="numeric"
            />
          </View>
        )}

        {/* Category filter for sellers tab */}
        {tab === 'sellers' && (
          <TextInput accessibilityLabel="Filter by category"
            style={[styles.search, { marginBottom: spacing[2] }]}
            value={category}
            onChangeText={setCategory}
            placeholder="Filter by category…"
            placeholderTextColor={colors.muted2}
          />
        )}

        {/* Dynamic category pills */}
        {dynamicCategories.length > 0 && !search.trim() && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing[2], paddingVertical: spacing[2] }}
          >
            {dynamicCategories.map((cat) => (
              <Pressable accessibilityRole="button"
                key={cat}
                onPress={() => selectCategory(cat)}
                style={[styles.pill, category === cat && styles.pillActive]}
              >
                <Text style={[styles.pillText, category === cat && styles.pillTextActive]}>{cat}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Products list */}
      {tab === 'products' ? (
        productsQuery.isLoading ? (
          <LoadingState label="Loading products…" />
        ) : productsQuery.isError ? (
          <ErrorState message="We couldn't load the market." onRetry={productsQuery.refetch} error={productsQuery.error} />
        ) : allProducts.length === 0 ? (
          <EmptyState
            title="No products found"
            description={
              hasFilters
                ? 'Try adjusting your search, category, or price filter.'
                : 'No products listed yet — check back soon as new sellers join PULA Market.'
            }
          />
        ) : (
          <FlatList
            data={allProducts}
            keyExtractor={(p) => p.id}
            numColumns={2}
            columnWrapperStyle={{ gap: spacing[3] }}
            contentContainerStyle={{ padding: spacing[5], gap: spacing[3], paddingBottom: 100 }}
            renderItem={({ item }) => (
              <ProductCard product={item} onPress={() => router.push(`/product/${item.id}`)} />
            )}
            onEndReached={() => {
              if (productsQuery.hasNextPage && !productsQuery.isFetchingNextPage) {
                productsQuery.fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              productsQuery.isFetchingNextPage ? <LoadingState label="Loading more…" /> : null
            }
          />
        )
      ) : /* Sellers tab */
      sellersQuery.isLoading ? (
        <LoadingState label="Loading sellers…" />
      ) : sellersQuery.isError ? (
        <ErrorState message="We couldn't load sellers." onRetry={sellersQuery.refetch} error={sellersQuery.error} />
      ) : allSellers.length === 0 ? (
        <EmptyState
          title="No sellers found"
          description={category ? `No sellers in "${category}" yet.` : 'No sellers registered yet.'}
        />
      ) : (
        <FlatList
          data={allSellers}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ padding: spacing[5], gap: spacing[4], paddingBottom: 100 }}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button"
              style={styles.sellerCard}
              onPress={() => router.push(`/business/${item.id}`)}
            >
              <View style={styles.sellerLogo}>
                <Text style={styles.sellerLogoText}>{item.name[0]?.toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sellerName}>{item.name}</Text>
                <Text style={styles.sellerMeta}>
                  {item.category}
                  {item.location ? ` · ${item.location}` : ''}
                </Text>
                {item.fulfilmentOptions.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                    {item.fulfilmentOptions.slice(0, 2).map((opt) => (
                      <View key={opt} style={styles.deliveryBadge}>
                        <Text style={styles.deliveryBadgeText}>
                          {opt === 'SELLER_DELIVERY' ? 'Delivers' : opt === 'MOMORIDE_DELIVERY' ? 'PULA Ride' : 'Pickup'}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </Pressable>
          )}
          onEndReached={() => {
            if (sellersQuery.hasNextPage && !sellersQuery.isFetchingNextPage) {
              sellersQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cartBtn: { width: 46, height: 46, borderRadius: radius.full, backgroundColor: colors.cardSunken, alignItems: 'center', justifyContent: 'center' },
  cartBadge: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.dangerStrong, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  cartBadgeText: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700' },
  sections: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[2] },
  section: { width: '48.5%', minHeight: 84, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: spacing[3] },
  sectionOn: { borderColor: colors.textGreen, backgroundColor: colors.goldSoft },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, marginTop: 2 },
  sectionTitleOn: { color: colors.textGreen },
  sectionHint: { fontSize: fontSize.xs, color: colors.muted },
  moreRow: { flexDirection: 'row', gap: spacing[2], flexWrap: 'wrap', marginBottom: spacing[3] },
  moreLink: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing[3], borderRadius: radius.full, borderWidth: 1, borderColor: colors.lineStrong },
  moreLinkText: { color: colors.ink, fontWeight: '600', fontSize: fontSize.sm },
  flex: { flex: 1, backgroundColor: colors.paper },
  headerWrap: { paddingHorizontal: spacing[5], paddingTop: spacing[4] },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing[3] },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.ink },
  tabBar: { flexDirection: 'row', marginBottom: spacing[3], borderRadius: radius.md, backgroundColor: colors.cardSunken, padding: 3 },
  tab: { flex: 1, paddingVertical: spacing[2], borderRadius: radius.sm, alignItems: 'center' },
  tabActive: { backgroundColor: colors.card, shadowColor: colors.ink, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  tabText: { fontSize: fontSize.sm, color: colors.muted, fontWeight: '600' },
  tabTextActive: { color: colors.ink },
  searchRow: { flexDirection: 'row', gap: spacing[2], marginBottom: spacing[2] },
  search: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.md,
    paddingHorizontal: spacing[4], paddingVertical: 11, fontSize: fontSize.base,
    backgroundColor: colors.card, color: colors.ink, marginBottom: spacing[2],
  },
  filterBtn: {
    width: 44, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  filterBtnActive: { backgroundColor: colors.goldSoft, borderColor: colors.gold },
  filterBtnText: { fontSize: fontSize.md },
  clearBtn: {
    width: 44, borderWidth: 1, borderColor: colors.dangerSoft, borderRadius: radius.md,
    backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center',
  },
  clearBtnText: { fontSize: fontSize.sm, color: colors.dangerStrong, fontWeight: '700' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginBottom: spacing[2] },
  priceLabel: { fontSize: fontSize.sm, color: colors.muted, fontWeight: '600' },
  priceInput: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.md,
    paddingHorizontal: spacing[3], paddingVertical: 8, fontSize: fontSize.base,
    backgroundColor: colors.card, color: colors.ink, width: 120,
  },
  pill: {
    paddingHorizontal: spacing[4], paddingVertical: spacing[2],
    borderRadius: radius.full, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  pillActive: { backgroundColor: colors.gold, borderColor: colors.goldStrong },
  pillText: { fontSize: fontSize.xs, color: colors.ink, fontWeight: '500' },
  pillTextActive: { color: colors.white, fontWeight: '700' },
  sellerCard: {
    flexDirection: 'row', gap: spacing[4], backgroundColor: colors.card,
    borderRadius: radius.lg, padding: spacing[4],
    shadowColor: colors.ink, shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
  },
  sellerLogo: {
    width: 48, height: 48, borderRadius: radius.full,
    backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center',
  },
  sellerLogoText: { fontSize: fontSize.xl, fontWeight: '700', color: colors.goldStrong },
  sellerName: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  sellerMeta: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  deliveryBadge: {
    paddingHorizontal: spacing[2], paddingVertical: 2, borderRadius: radius.sm,
    backgroundColor: colors.successSoft, borderWidth: 1, borderColor: '#a8e0a7',
  },
  deliveryBadgeText: { fontSize: 10, color: colors.successStrong, fontWeight: '700' },
});
