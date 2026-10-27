import { useMutation, useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { MoneyDisplay } from '../../components/MoneyDisplay';
import { EmptyState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { marketApi } from '../../services/marketApi';
import type { BasketComparisonResponse, CanonicalProductResponse } from '../../types/api';

interface BasketLine {
  canonicalProduct: CanonicalProductResponse;
  quantity: number;
}

export default function CompareBasketScreen() {
  const [query, setQuery] = useState('');
  const [lines, setLines] = useState<BasketLine[]>([]);
  const [comparison, setComparison] = useState<BasketComparisonResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const searchQuery = useQuery({
    queryKey: ['canonical-products-search', query],
    queryFn: () => marketApi.searchCanonicalProducts({ q: query, size: 8 }),
    enabled: query.trim().length > 0,
  });

  const compare = useMutation({
    mutationFn: () =>
      marketApi.compareBasket({
        items: lines.map((l) => ({ canonicalProductId: l.canonicalProduct.id, quantity: l.quantity })),
      }),
    onSuccess: (r) => {
      setComparison(r);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not compare this basket');
    },
  });

  function addLine(product: CanonicalProductResponse) {
    setLines((current) => (current.some((l) => l.canonicalProduct.id === product.id) ? current : [...current, { canonicalProduct: product, quantity: 1 }]));
    setQuery('');
  }

  function updateQuantity(id: string, delta: number) {
    setLines((current) => current.map((l) => (l.canonicalProduct.id === id ? { ...l, quantity: Math.max(1, l.quantity + delta) } : l)));
  }

  function removeLine(id: string) {
    setLines((current) => current.filter((l) => l.canonicalProduct.id !== id));
    setComparison(null);
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Compare My Basket', headerStyle: { backgroundColor: colors.paper } }} />

      <Text style={styles.helperText}>
        Add a few items and see which sellers work out cheapest — this is an estimate based on listed prices, not a
        live checkout total.
      </Text>

      <Card style={styles.formCard}>
        <TextInput accessibilityLabel="Search for an item to compare"
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Search for an item, e.g. Full Cream Milk 2L…"
          placeholderTextColor={colors.muted2}
        />
        {(searchQuery.data?.content ?? []).map((r) => (
          <Pressable accessibilityRole="button" key={r.id} style={styles.searchResultRow} onPress={() => addLine(r)}>
            <Text style={styles.searchResultText}>
              {r.name} {r.brand ? `· ${r.brand}` : ''}
            </Text>
          </Pressable>
        ))}

        {lines.length === 0 ? (
          <Text style={styles.emptyText}>Your basket is empty — search above to add items.</Text>
        ) : (
          <View style={{ marginTop: spacing[4], gap: spacing[3] }}>
            {lines.map((line) => (
              <View key={line.canonicalProduct.id} style={styles.basketRow}>
                <Text style={styles.basketRowName}>{line.canonicalProduct.name}</Text>
                <View style={styles.quantityStepper}>
                  <Pressable accessibilityRole="button" onPress={() => updateQuantity(line.canonicalProduct.id, -1)} style={styles.stepperButton}>
                    <Text style={styles.stepperButtonText}>−</Text>
                  </Pressable>
                  <Text style={styles.quantityText}>{line.quantity}</Text>
                  <Pressable accessibilityRole="button" onPress={() => updateQuantity(line.canonicalProduct.id, 1)} style={styles.stepperButton}>
                    <Text style={styles.stepperButtonText}>+</Text>
                  </Pressable>
                </View>
                <Pressable accessibilityRole="button" onPress={() => removeLine(line.canonicalProduct.id)}>
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {lines.length > 0 ? (
          <Button
            label={compare.isPending ? 'Comparing…' : 'Compare prices'}
            onPress={() => compare.mutate()}
            loading={compare.isPending}
            fullWidth
            style={{ marginTop: spacing[5] }}
          />
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </Card>

      {comparison ? (
        <Card style={styles.formCard}>
          <Text style={styles.sectionTitle}>Estimated totals by seller</Text>
          {comparison.storeTotals.length === 0 ? (
            <EmptyState title="No matching sellers found" description="None of these items have a linked seller listing yet." />
          ) : (
            <>
              {comparison.storeTotals.map((store) => {
                const isCheapestComplete = comparison.cheapestCompleteStore?.businessId === store.businessId;
                return (
                  <View key={store.businessId} style={[styles.storeRow, isCheapestComplete && styles.storeRowCheapest]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.storeName}>{store.businessName}</Text>
                      {!store.completeBasket ? (
                        <Text style={styles.storeMeta}>
                          {store.itemsFound}/{store.itemsRequested} items available
                        </Text>
                      ) : null}
                      {isCheapestComplete ? <Text style={styles.cheapestBadge}>Cheapest full basket</Text> : null}
                      {store.minimumOrderAmount !== null && !store.meetsMinimumOrder ? (
                        <Text style={styles.storeMeta}>
                          Needs a minimum order of <MoneyDisplay amount={store.minimumOrderAmount} currency={store.currency} /> to qualify
                        </Text>
                      ) : null}
                      {store.deliveryFee !== null ? (
                        <Text style={styles.storeMeta}>
                          + <MoneyDisplay amount={store.deliveryFee} currency={store.currency} /> delivery
                        </Text>
                      ) : null}
                    </View>
                    <MoneyDisplay amount={store.estimatedTotal} currency={store.currency} style={styles.storeAmount} />
                  </View>
                );
              })}
              {comparison.potentialSavings !== null && comparison.currency ? (
                <Text style={styles.savingsText}>
                  Potential savings by choosing the cheapest full basket:{' '}
                  <MoneyDisplay amount={comparison.potentialSavings} currency={comparison.currency} />
                </Text>
              ) : null}
            </>
          )}
        </Card>
      ) : null}

      {comparison?.fewestDeliveriesPlan && comparison.fewestDeliveriesPlan.length > 1 ? (
        <Card style={styles.formCard}>
          <Text style={styles.sectionTitle}>Or, pick it up in fewer trips</Text>
          <Text style={styles.helperText}>
            A combination of sellers that covers your whole basket using as few stores as possible — not
            necessarily the cheapest, but fewer deliveries to arrange.
          </Text>
          {comparison.fewestDeliveriesPlan.map((stop) => (
            <View key={stop.businessId} style={styles.storeRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.storeName}>{stop.businessName}</Text>
                <Text style={styles.storeMeta}>
                  {stop.canonicalProductIdsCoveredHere.length} item{stop.canonicalProductIdsCoveredHere.length === 1 ? '' : 's'} from here
                </Text>
              </View>
              <MoneyDisplay
                amount={stop.deliveryFee ? stop.subtotal + stop.deliveryFee : stop.subtotal}
                currency={comparison.currency ?? 'ZAR'}
                style={styles.storeAmount}
              />
            </View>
          ))}
          {comparison.fewestDeliveriesPlanTotal !== null && comparison.currency ? (
            <Text style={styles.savingsText}>
              Total across {comparison.fewestDeliveriesPlan.length} stores:{' '}
              <MoneyDisplay amount={comparison.fewestDeliveriesPlanTotal} currency={comparison.currency} />
            </Text>
          ) : null}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  helperText: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginBottom: spacing[4],
    lineHeight: 20,
  },
  formCard: {
    marginBottom: spacing[5],
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.paper,
    color: colors.ink,
  },
  searchResultRow: {
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  searchResultText: {
    fontSize: fontSize.sm,
    color: colors.ink,
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: spacing[4],
  },
  basketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  basketRowName: {
    fontSize: fontSize.sm,
    color: colors.ink,
    flex: 1,
  },
  quantityStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginHorizontal: spacing[3],
  },
  stepperButton: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonText: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
  },
  quantityText: {
    fontSize: fontSize.sm,
    color: colors.ink,
    minWidth: 20,
    textAlign: 'center',
  },
  removeText: {
    fontSize: fontSize.xs,
    color: colors.dangerStrong,
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  storeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  storeRowCheapest: {
    backgroundColor: colors.goldSoft,
  },
  storeName: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
  },
  storeMeta: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  cheapestBadge: {
    fontSize: fontSize.xs,
    color: colors.success,
    fontWeight: '700',
    marginTop: 2,
  },
  storeAmount: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.ink,
  },
  savingsText: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: spacing[4],
  },
});
