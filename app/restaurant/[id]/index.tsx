import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Badge, Card, PageHeader } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { FoodReviewsPanel } from '../../../components/food/FoodReviewsPanel';
import { ModifierSheet } from '../../../components/food/ModifierSheet';
import { formatMoney } from '../../../components/MoneyDisplay';
import { ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { resolveImageUrl } from '../../../lib/imageUrl';
import { FULFILMENT_OPTION_LABELS } from '../../../lib/marketLabels';
import { foodApi } from '../../../services/foodApi';
import { marketApi } from '../../../services/marketApi';
import { prettyToken, ratingLabel, type MenuItem } from '../../../types/food';

export default function RestaurantScreen() {
  const { id, branch } = useLocalSearchParams<{ id: string; branch?: string }>();
  const queryClient = useQueryClient();
  const [branchId, setBranchId] = useState(branch ?? '');
  const [choosing, setChoosing] = useState<MenuItem | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);

  const restaurant = useQuery({ queryKey: ['restaurant', id], queryFn: () => foodApi.restaurant(id) });
  const menu = useQuery({ queryKey: ['restaurant-menu', id, branchId], queryFn: () => foodApi.menu(id, branchId || undefined) });

  async function add(item: MenuItem, modifierIds: string[], quantity: number) {
    await marketApi.addToCart({ productId: item.id, quantity, modifierIds: modifierIds.length > 0 ? modifierIds : undefined });
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    setMessage(`${item.name} added to your cart`);
  }

  async function quickAdd(item: MenuItem) {
    setAddingId(item.id);
    setMessage(null);
    try {
      await add(item, [], 1);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not add to cart');
    } finally {
      setAddingId(null);
    }
  }

  if (restaurant.isLoading) return <LoadingState label="Loading restaurant…" />;
  if (restaurant.isError || !restaurant.data) return <ErrorState message="We couldn't load this restaurant." onRetry={restaurant.refetch} error={restaurant.error} />;
  const r = restaurant.data;
  const b = r.branches.find((x) => x.id === branchId);
  const options = b && b.fulfilmentOptions.length > 0 ? b.fulfilmentOptions : r.fulfilmentOptions;
  const fee = b?.deliveryFee ?? r.deliveryFee;
  const minOrder = b?.minimumOrder ?? r.minimumOrder;
  const hours = b && b.operatingHours.length > 0 ? b.operatingHours : r.operatingHours;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: r.name, headerStyle: { backgroundColor: colors.paper } }} />
      <View style={styles.logoWrap}>
        {r.logoUrl && !logoFailed ? (
          <Image
            source={{ uri: resolveImageUrl(r.logoUrl) }}
            style={styles.restaurantDetailLogo}
            resizeMode="contain"
            onError={() => setLogoFailed(true)}
          />
        ) : (
          <View style={[styles.restaurantDetailLogo, styles.logoPlaceholder]}>
            <Text style={styles.logoInitial}>{r.name.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}
      </View>
      <PageHeader title={r.name} subtitle={r.description ?? undefined} />

      <Card style={{ gap: spacing[2] }}>
        <View style={styles.row}>
          {!r.open ? <Badge label={r.closedReason ?? 'Closed'} fg={colors.dangerStrong} bg={colors.dangerSoft} /> : null}
          <Text style={styles.fact}>{ratingLabel(0, 0, r.rating, r.ratingCount)}</Text>
        </View>
        {r.location ? <Text style={styles.muted}>{r.location}</Text> : null}
        <Text style={styles.fact}>Get it by: {options.map((o) => FULFILMENT_OPTION_LABELS[o] ?? o).join(' · ') || 'Ask the restaurant'}</Text>
        {fee != null ? <Text style={styles.fact}>PULA delivery fee: {formatMoney(fee, 'ZAR')}</Text> : null}
        {minOrder != null ? <Text style={styles.fact}>Minimum order: {formatMoney(minOrder, 'ZAR')}</Text> : null}
        {b?.prepMinutes != null ? <Text style={styles.fact}>Preparation: about {b.prepMinutes} min</Text> : null}
        {hours.length > 0 ? <Text style={styles.fact}>Hours: {hours.join(' · ')}</Text> : null}
        {r.contactPhone ? <Text style={styles.fact}>Phone: {r.contactPhone}</Text> : null}
        {r.branches.length > 0 ? (
          <View style={{ gap: spacing[2] }}>
            <Text style={styles.label}>Branch</Text>
            <View style={styles.chipRow}>
              {r.branches.map((x) => (
                <Pressable accessibilityRole="button" key={x.id} style={[styles.chip, branchId === x.id && styles.chipOn, !x.open && { opacity: 0.55 }]} onPress={() => setBranchId(x.id)}>
                  <Text style={styles.chipText}>{x.name}{x.area ? ` · ${x.area}` : ''}{x.open ? '' : ' (closed)'}</Text>
                </Pressable>
              ))}
            </View>
            {!b ? <Text style={styles.muted}>Menu prices can differ by branch. Choose a branch to see its prices and what's available there.</Text> : null}
          </View>
        ) : null}
      </Card>

      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Button label="Go to cart" onPress={() => router.push('/(tabs)/market/cart')} variant="secondary" />

      {menu.isLoading ? <LoadingState label="Loading menu…" /> : menu.isError || !menu.data ? (
        <ErrorState message="We couldn't load the menu." onRetry={menu.refetch} error={menu.error} />
      ) : (
        menu.data.categories.map((cat) => (
          <Card key={cat.id ?? 'other'} style={{ gap: spacing[2] }}>
            <Text style={styles.cat}>{cat.name}</Text>
            {cat.items.map((item) => (
              <View key={item.id} style={styles.item}>
                <MenuItemImage imageUrl={item.imageUrl} name={item.name} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  {item.description ? <Text style={styles.muted}>{item.description}</Text> : null}
                  <Text style={styles.muted}>
                    {[item.portionDescription || (item.portionSize ? `${prettyToken(item.portionSize)} portion` : null),
                      item.sides.length ? `with ${item.sides.map(prettyToken).join(', ')}` : null,
                      item.spiceLevel ? `spice: ${prettyToken(item.spiceLevel)}` : null,
                      item.prepMinutes != null ? `~${item.prepMinutes} min` : null].filter(Boolean).join(' · ')}
                  </Text>
                  {item.allergens.length > 0 ? <Text style={styles.muted}>Contains: {item.allergens.map(prettyToken).join(', ')}</Text> : null}
                  <Text style={styles.muted}>{ratingLabel(item.rating, item.ratingCount, 0, 0)}</Text>
                  <Pressable accessibilityRole="button" onPress={() => router.push(item.canonicalProductId ? `/market/food/compare?canonicalId=${item.canonicalProductId}` : `/market/food/compare?productId=${item.id}`)}>
                    <Text style={styles.link}>Compare with other restaurants</Text>
                  </Pressable>
                </View>
                <View style={{ alignItems: 'flex-end', gap: spacing[2] }}>
                  <Text style={styles.price}>{formatMoney(item.price, item.currency)}</Text>
                  {!item.available ? (
                    <Badge label={item.unavailableReason ?? 'Unavailable'} fg={colors.dangerStrong} bg={colors.dangerSoft} />
                  ) : item.modifierGroups.length > 0 ? (
                    <Button label="Choose & add" onPress={() => setChoosing(item)} />
                  ) : (
                    <Button label="Add" onPress={() => quickAdd(item)} loading={addingId === item.id} />
                  )}
                </View>
              </View>
            ))}
          </Card>
        ))
      )}

      <Card style={{ gap: spacing[2] }}>
        <Text style={styles.cat}>Reviews</Text>
        <FoodReviewsPanel targetType="BUSINESS" targetId={r.id} />
      </Card>

      <ModifierSheet item={choosing} visible={!!choosing} onClose={() => setChoosing(null)} onAdd={(ids, qty) => (choosing ? add(choosing, ids, qty) : Promise.resolve())} />
    </ScrollView>
  );
}

function MenuItemImage({ imageUrl, name }: { imageUrl: string | null; name: string }) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <Image
        source={{ uri: resolveImageUrl(imageUrl) }}
        style={styles.menuItemImage}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View style={[styles.menuItemImage, styles.menuItemImagePlaceholder]}>
      <Text style={styles.menuItemImageInitial}>{name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  logoWrap: { alignItems: 'center', marginBottom: spacing[2] },
  restaurantDetailLogo: { width: 112, height: 112, borderRadius: radius.lg, backgroundColor: colors.card },
  logoPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  logoInitial: { fontSize: 36, fontWeight: '700', color: colors.ink },
  container: { padding: spacing[5], paddingBottom: spacing[16], gap: spacing[4] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
  fact: { fontSize: fontSize.sm, color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.muted },
  link: { fontSize: fontSize.xs, color: colors.goldStrong, fontWeight: '600' },
  message: { fontSize: fontSize.sm, color: colors.successStrong },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: 6, backgroundColor: colors.card },
  chipOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  chipText: { fontSize: fontSize.sm, color: colors.ink },
  cat: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[3], borderTopWidth: 1, borderTopColor: colors.line },
  menuItemImage: { width: 76, height: 76, borderRadius: radius.md, backgroundColor: colors.cardSunken },
  menuItemImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  menuItemImageInitial: { fontSize: fontSize.xl, fontWeight: '700', color: colors.muted2 },
  itemName: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  price: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
});
