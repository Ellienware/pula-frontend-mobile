import { clearActiveSaveToBuy, getActiveSaveToBuy } from '../../services/saveToBuyContext';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  FlatList, Modal, Pressable, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { StockPlanPanel } from '../../components/StockPlanPanel';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { marketApi } from '../../services/marketApi';
import type { WholesaleProductResponse } from '../../types/api';
import { DemoPaymentNotice } from '../../components/DemoPaymentNotice';
import { Icon } from '../../components/Icon';

const FULFILMENT_OPTIONS = [
  { value: 'SELF_COLLECTION', label: 'Self collection (free)' },
  { value: 'WHOLESALER_DELIVERY', label: 'Supplier delivers' },
  { value: 'PULA_RIDE_DELIVERY', label: 'PULA Ride delivery' },
] as const;

/**
 * PULA Market — Stock (brief §11, Phase 6). B2B procurement marketplace.
 * Buyers browse wholesale catalogues, manage a stock cart, and place stock
 * orders grouped by supplier (brief §14-15).
 */
export default function StockMarketScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [cartVisible, setCartVisible] = useState(false);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [fulfilment, setFulfilment] = useState<'SELF_COLLECTION' | 'WHOLESALER_DELIVERY' | 'PULA_RIDE_DELIVERY'>('SELF_COLLECTION');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const productsQuery = useInfiniteQuery({
    queryKey: ['wholesale-products', search, category],
    queryFn: ({ pageParam = 0 }) =>
      marketApi.wholesaleProducts({ q: search.trim() || undefined, category: category || undefined, page: pageParam, size: 12 }),
    getNextPageParam: (last, all) => (!last.last ? all.length : undefined),
    initialPageParam: 0,
  });

  const cartQuery = useQuery({
    queryKey: ['stock-cart'],
    queryFn: marketApi.stockCart,
  });

  const addToCart = useMutation({
    mutationFn: (product: WholesaleProductResponse) =>
      marketApi.addToStockCart(product.id, product.moq),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['stock-cart'] }),
  });

  const removeFromCart = useMutation({
    mutationFn: (wholesaleProductId: string) =>
      marketApi.removeFromStockCart(wholesaleProductId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['stock-cart'] }),
  });

  const checkout = useMutation({
    mutationFn: () =>
      marketApi.checkoutStock(
        Math.random().toString(36).slice(2),
        fulfilment,
        fulfilment !== 'SELF_COLLECTION' ? deliveryAddress : undefined,
        getActiveSaveToBuy('STOCK')?.id,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock-cart'] });
      queryClient.invalidateQueries({ queryKey: ['my-stock-orders'] });
      clearActiveSaveToBuy();
      setCheckoutVisible(false);
      setCartVisible(false);
      router.push('/market/stock-orders');
    },
    onError: (e) =>
      setCheckoutError(e instanceof ApiError || e instanceof NetworkError ? e.message : 'Checkout failed. Please try again.'),
  });

  const allProducts = productsQuery.data?.pages.flatMap((p) => p.content) ?? [];
  const cart = cartQuery.data;
  const cartCount = cart?.items.length ?? 0;

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View>
            <Text style={styles.title}>PULA Market</Text>
            <Text style={styles.subtitle}>Stock your business</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing[2] }}>
            <Pressable onPress={() => router.push('/market/catalogue')} style={styles.actionBtn} accessibilityRole="button" accessibilityLabel="My wholesale catalogue">
              <Text style={styles.actionBtnText}>My catalogue</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setCartVisible(true)} style={styles.cartBtn}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="cart" size={18} color={colors.ink} /><Text style={styles.cartBtnText}>{cartCount > 0 ? cartCount : ''}</Text></View>
            </Pressable>
          </View>
        </View>

        <View style={styles.searchRow}>
          <TextInput accessibilityLabel="Search wholesale products"
            style={[styles.search, { flex: 1 }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search wholesale products…"
            placeholderTextColor={colors.muted2}
          />
          <TextInput accessibilityLabel="Category"
            style={[styles.search, { width: 120 }]}
            value={category}
            onChangeText={setCategory}
            placeholder="Category…"
            placeholderTextColor={colors.muted2}
          />
        </View>
      </View>

      <StockPlanPanel />

      {/* Products */}
      {productsQuery.isLoading ? (
        <LoadingState label="Loading wholesale products…" />
      ) : productsQuery.isError ? (
        <ErrorState message="Could not load wholesale products." onRetry={productsQuery.refetch} error={productsQuery.error} />
      ) : allProducts.length === 0 ? (
        <EmptyState
          title="No wholesale products found"
          description={search || category ? 'Try a different search or category.' : 'No suppliers have listed products yet.'}
        />
      ) : (
        <FlatList
          data={allProducts}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ gap: spacing[3] }}
          contentContainerStyle={{ padding: spacing[5], gap: spacing[3], paddingBottom: 100 }}
          renderItem={({ item: p }) => (
            <View style={styles.productCard}>
              <Text style={styles.supplierName}>{p.supplierBusinessName}</Text>
              <Text style={styles.productName} numberOfLines={2}>{p.name}</Text>
              {p.sku ? <Text style={styles.sku}>SKU: {p.sku}</Text> : null}
              <View style={styles.badgeRow}>
                <View style={styles.badge}><Text style={styles.badgeText}>R{p.pricePerPack}/pack</Text></View>
                <View style={styles.badgeMuted}><Text style={styles.badgeMutedText}>{p.packSize} units</Text></View>
              </View>
              <Text style={styles.moqText}>Min order: {p.moq} pack{p.moq !== 1 ? 's' : ''}</Text>
              {p.availableStock === 0 ? (
                <View style={[styles.addBtn, { backgroundColor: colors.line }]}>
                  <Text style={{ color: colors.muted, fontWeight: '700', fontSize: fontSize.sm }}>Out of stock</Text>
                </View>
              ) : (
                <Pressable accessibilityRole="button"
                  style={styles.addBtn}
                  onPress={() => addToCart.mutate(p)}
                  disabled={addToCart.isPending}
                >
                  <Text style={styles.addBtnText}>Add {p.moq} pack{p.moq !== 1 ? 's' : ''}</Text>
                </Pressable>
              )}
            </View>
          )}
          onEndReached={() => productsQuery.hasNextPage && !productsQuery.isFetchingNextPage && productsQuery.fetchNextPage()}
          onEndReachedThreshold={0.4}
          ListFooterComponent={productsQuery.isFetchingNextPage ? <LoadingState label="Loading more…" /> : null}
        />
      )}

      {/* Stock Cart Modal */}
      <Modal visible={cartVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Stock cart</Text>
            <Pressable accessibilityRole="button" onPress={() => setCartVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </Pressable>
          </View>

          {!cart || cart.items.length === 0 ? (
            <EmptyState title="Stock cart is empty" description="Browse wholesale products and add them here." />
          ) : (
            <ScrollView contentContainerStyle={{ padding: spacing[5], gap: spacing[4] }}>
              <DemoPaymentNotice kind="checkout" />
              {cart.validationMessages.length > 0 && (
                <View style={styles.warningBox}>
                  {cart.validationMessages.map((msg, i) => (
                    <Text key={i} style={styles.warningText}>⚠ {msg}</Text>
                  ))}
                </View>
              )}

              {cart.items.map((item) => (
                <View key={item.id} style={styles.cartItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cartItemName}>{item.productName}</Text>
                    <Text style={styles.cartItemMeta}>{item.supplierBusinessName}</Text>
                    <Text style={styles.cartItemMeta}>
                      {item.quantityPacks} packs × R{item.pricePerPack} = R{item.lineTotal}
                    </Text>
                    {!item.moqMet && <Text style={styles.errorText}>Min {item.moq} packs</Text>}
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => removeFromCart.mutate(item.wholesaleProductId)}>
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
              ))}

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Subtotal</Text>
                <Text style={styles.totalAmount}>R{cart.subtotal}</Text>
              </View>

              <Button
                label="Proceed to checkout"
                onPress={() => { setCartVisible(false); setCheckoutVisible(true); }}
                disabled={!cart.valid}
                fullWidth
              />
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* Checkout Modal */}
      <Modal visible={checkoutVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Place stock order</Text>
            <Pressable accessibilityRole="button" onPress={() => setCheckoutVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing[5], gap: spacing[4] }}>
            <Text style={styles.sectionLabel}>Delivery method</Text>
            {FULFILMENT_OPTIONS.map((opt) => (
              <Pressable accessibilityRole="button"
                key={opt.value}
                style={[styles.radioRow, fulfilment === opt.value && styles.radioRowSelected]}
                onPress={() => setFulfilment(opt.value)}
              >
                <View style={[styles.radioCircle, fulfilment === opt.value && styles.radioCircleSelected]} />
                <Text style={styles.radioLabel}>{opt.label}</Text>
              </Pressable>
            ))}

            {fulfilment !== 'SELF_COLLECTION' && (
              <View>
                <Text style={styles.sectionLabel}>Delivery address</Text>
                <TextInput accessibilityLabel="Where should we deliver?"
                  style={styles.input}
                  value={deliveryAddress}
                  onChangeText={setDeliveryAddress}
                  placeholder="Where should we deliver?"
                  placeholderTextColor={colors.muted2}
                />
              </View>
            )}

            {checkoutError && <Text style={styles.errorText}>{checkoutError}</Text>}

            <Button
              label={checkout.isPending ? 'Placing orders…' : 'Confirm stock order'}
              onPress={() => checkout.mutate()}
              disabled={checkout.isPending || (fulfilment !== 'SELF_COLLECTION' && !deliveryAddress.trim())}
              loading={checkout.isPending}
              fullWidth
            />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  header: { paddingHorizontal: spacing[5], paddingTop: spacing[4], paddingBottom: spacing[2] },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing[3] },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.ink },
  subtitle: { fontSize: fontSize.sm, color: colors.muted },
  searchRow: { flexDirection: 'row', gap: spacing[2] },
  search: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.md,
    paddingHorizontal: spacing[3], paddingVertical: 10, fontSize: fontSize.sm,
    backgroundColor: colors.card, color: colors.ink,
  },
  actionBtn: { backgroundColor: colors.tealSoft, paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radius.full },
  actionBtnText: { color: colors.tealStrong, fontWeight: '700', fontSize: fontSize.sm },
  cartBtn: { backgroundColor: colors.goldSoft, paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radius.full },
  cartBtnText: { color: colors.goldStrong, fontWeight: '700', fontSize: fontSize.base },
  productCard: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius.lg,
    padding: spacing[4], gap: spacing[2],
    shadowColor: colors.ink, shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
  },
  supplierName: { fontSize: fontSize.xs, color: colors.muted, fontWeight: '600' },
  productName: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  sku: { fontSize: 10, color: colors.muted2 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  badge: { backgroundColor: colors.goldSoft, borderRadius: radius.sm, paddingHorizontal: spacing[2], paddingVertical: 2 },
  badgeText: { fontSize: 10, color: colors.goldStrong, fontWeight: '700' },
  badgeMuted: { backgroundColor: colors.cardSunken, borderRadius: radius.sm, paddingHorizontal: spacing[2], paddingVertical: 2 },
  badgeMutedText: { fontSize: 10, color: colors.muted },
  moqText: { fontSize: 10, color: colors.muted },
  addBtn: { backgroundColor: colors.gold, borderRadius: radius.md, paddingVertical: spacing[2], alignItems: 'center' },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: fontSize.xs },
  modalContainer: { flex: 1, backgroundColor: colors.paper },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing[5], borderBottomWidth: 1, borderBottomColor: colors.line },
  modalTitle: { fontSize: fontSize.lg, fontWeight: '800', color: colors.ink },
  closeBtn: { fontSize: fontSize.lg, color: colors.muted },
  warningBox: { backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: spacing[4], gap: spacing[1] },
  warningText: { color: colors.dangerStrong, fontSize: fontSize.sm },
  cartItem: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3] },
  cartItemName: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  cartItemMeta: { fontSize: fontSize.xs, color: colors.muted },
  removeText: { color: colors.dangerStrong, fontWeight: '700', fontSize: fontSize.sm },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing[3], borderTopWidth: 1, borderTopColor: colors.line },
  totalLabel: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  totalAmount: { fontSize: fontSize.base, fontWeight: '800', color: colors.ink },
  sectionLabel: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[4], borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  radioRowSelected: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  radioCircle: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.line },
  radioCircleSelected: { borderColor: colors.gold, backgroundColor: colors.gold },
  radioLabel: { fontSize: fontSize.sm, color: colors.ink },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: spacing[4], paddingVertical: 12, fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
  errorText: { color: colors.dangerStrong, fontSize: fontSize.sm },
});
