import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { Badge, Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { MoneyDisplay } from '../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing, statusTone } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { marketApi } from '../../services/marketApi';
import type { CanonicalProductResponse, CanonicalProductSuggestionResponse, ProductResponse } from '../../types/api';
import type { MatchClassification } from '../../types/enums';

export default function SellerProductsScreen() {
  const queryClient = useQueryClient();
  const businessQuery = useQuery({ queryKey: ['my-business'], queryFn: marketApi.myBusiness });
  const businessId = businessQuery.data?.id;

  const productsQuery = useQuery({
    queryKey: ['business-products', businessId],
    queryFn: () => marketApi.businessProducts(businessId!),
    enabled: !!businessId,
  });

  const [editing, setEditing] = useState<ProductResponse | 'new' | null>(null);
  const [archiving, setArchiving] = useState<ProductResponse | null>(null);

  const archive = useMutation({
    mutationFn: (productId: string) => marketApi.deleteProduct(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-products', businessId] });
      setArchiving(null);
    },
  });

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ headerShown: true, title: 'My Products', headerStyle: { backgroundColor: colors.paper } }} />

      <Pressable accessibilityRole="button" onPress={() => setEditing('new')} style={styles.newButton}>
        <Text style={styles.newButtonText}>＋ New Product</Text>
      </Pressable>

      {productsQuery.isLoading ? (
        <LoadingState label="Loading products…" />
      ) : productsQuery.isError ? (
        <ErrorState message="We couldn't load your products." onRetry={productsQuery.refetch} error={productsQuery.error} />
      ) : (productsQuery.data?.content ?? []).length === 0 ? (
        <EmptyState title="No products yet" description="Add your first product to start selling." />
      ) : (
        <FlatList
          data={productsQuery.data!.content}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing[5], gap: spacing[3] }}
          renderItem={({ item }) => {
            const tone = statusTone(item.status);
            return (
              <Card>
                <View style={styles.row}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Badge label={item.status} fg={tone.fg} bg={tone.bg} />
                </View>
                <View style={styles.row}>
                  <MoneyDisplay amount={item.price} currency={item.currency} size="sm" />
                  <Text style={styles.stock}>{item.isService ? 'Service' : `${item.stock} in stock`}</Text>
                </View>
                <View style={styles.actionsRow}>
                  <Pressable accessibilityRole="button" onPress={() => setEditing(item)}>
                    <Text style={styles.actionText}>Edit</Text>
                  </Pressable>
                  {item.status !== 'ARCHIVED' ? (
                    <Pressable accessibilityRole="button" onPress={() => setArchiving(item)}>
                      <Text style={[styles.actionText, styles.actionDanger]}>Archive</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            );
          }}
        />
      )}

      {editing ? (
        <ProductFormModal
          product={editing === 'new' ? null : editing}
          businessId={businessId ?? ''}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <ConfirmDialog
        visible={!!archiving}
        title="Archive this product?"
        message={archiving ? `"${archiving.name}" will no longer be visible in the market.` : undefined}
        confirmLabel="Archive"
        destructive
        loading={archive.isPending}
        onConfirm={() => archiving && archive.mutate(archiving.id)}
        onCancel={() => setArchiving(null)}
      />
    </View>
  );
}

/**
 * Only shown when editing an existing product — mirrors the web app's
 * ProductFormModal.CanonicalLinkSection exactly. Never auto-links: every
 * suggestion requires the seller to explicitly tap it and choose
 * EXACT_MATCH or SIMILAR_ALTERNATIVE. See ProductService.linkCanonicalProduct's
 * javadoc for why this stays a seller decision, never an automatic one.
 */
function CanonicalLinkSection({ product, onLinked }: { product: ProductResponse; onLinked: (p: ProductResponse) => void }) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CanonicalProductResponse[]>([]);
  const [suggestions, setSuggestions] = useState<CanonicalProductSuggestionResponse[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    marketApi.suggestCanonicalProducts(product.id).then(setSuggestions).catch(() => setSuggestions([]));
  }, [product.id]);

  React.useEffect(() => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    const timeout = setTimeout(() => {
      marketApi
        .searchCanonicalProducts({ q: query, size: 6 })
        .then((page) => setSearchResults(page.content))
        .catch(() => setSearchResults([]));
    }, 250);
    return () => clearTimeout(timeout);
  }, [query]);

  async function link(canonicalProductId: string, classification: MatchClassification) {
    setBusy(true);
    setError(null);
    try {
      const updated = await marketApi.linkCanonicalProduct(product.id, { canonicalProductId, classification });
      onLinked(updated);
      setQuery('');
      setSearchResults([]);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not link this product');
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    setBusy(true);
    try {
      const updated = await marketApi.linkCanonicalProduct(product.id, { canonicalProductId: null });
      onLinked(updated);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not unlink');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing[3], marginTop: spacing[2] }}>
      <Text style={styles.label}>Price comparison</Text>
      {product.canonicalProductId ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
          <Badge
            label={product.matchClassification === 'EXACT_MATCH' ? 'Exact match' : 'Similar alternative'}
            fg={colors.tealStrong}
            bg={colors.tealSoft}
          />
          <Pressable accessibilityRole="button" disabled={busy} onPress={unlink}>
            <Text style={{ color: colors.dangerStrong, fontSize: fontSize.xs, fontWeight: '600' }}>Unlink</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={{ fontSize: fontSize.xs, color: colors.muted, marginBottom: spacing[2] }}>
            Link this listing to a canonical product so buyers can compare its price with other sellers.
          </Text>
          {suggestions.map((s) => (
            <View key={s.canonicalProduct.id} style={styles.canonicalRow}>
              <Text style={{ fontSize: fontSize.sm, color: colors.ink, flex: 1 }}>{s.canonicalProduct.name}</Text>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => link(s.canonicalProduct.id, 'EXACT_MATCH')}>
                <Text style={styles.canonicalAction}>Exact</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => link(s.canonicalProduct.id, 'SIMILAR_ALTERNATIVE')}>
                <Text style={styles.canonicalAction}>Similar</Text>
              </Pressable>
            </View>
          ))}
          <TextInput accessibilityLabel="Or search for a product"
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder="Or search for a product…"
            placeholderTextColor={colors.muted2}
          />
          {searchResults.map((r) => (
            <View key={r.id} style={styles.canonicalRow}>
              <Text style={{ fontSize: fontSize.sm, color: colors.ink, flex: 1 }}>{r.name}</Text>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => link(r.id, 'EXACT_MATCH')}>
                <Text style={styles.canonicalAction}>Exact</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => link(r.id, 'SIMILAR_ALTERNATIVE')}>
                <Text style={styles.canonicalAction}>Similar</Text>
              </Pressable>
            </View>
          ))}
        </>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function ProductFormModal({ product, businessId, onClose }: { product: ProductResponse | null; businessId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [category, setCategory] = useState(product?.category ?? '');
  const [price, setPrice] = useState(product ? String(product.price) : '');
  const [stock, setStock] = useState(product ? String(product.stock) : '0');
  const [isService, setIsService] = useState(product?.isService ?? false);
  const [error, setError] = useState<string | null>(null);
  const [linkedProduct, setLinkedProduct] = useState(product);

  const create = useMutation({
    mutationFn: () =>
      marketApi.createProduct({
        name: name.trim(),
        description: description.trim() || undefined,
        category: category.trim(),
        price: Number(price),
        isService,
        stock: isService ? 0 : Number(stock),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-products', businessId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not create this product.'),
  });

  const update = useMutation({
    mutationFn: () =>
      marketApi.updateProduct(product!.id, {
        name: name.trim(),
        description: description.trim() || undefined,
        category: category.trim(),
        price: Number(price),
        stock: isService ? undefined : Number(stock),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-products', businessId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not save changes.'),
  });

  const canSubmit = name.trim().length > 0 && category.trim().length > 0 && Number(price) > 0;
  const isPending = create.isPending || update.isPending;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.sheetTitle}>{product ? 'Edit Product' : 'New Product'}</Text>

            <Text style={styles.label}>Name</Text>
            <TextInput accessibilityLabel="Product name" style={styles.input} value={name} onChangeText={setName} placeholder="Product name" placeholderTextColor={colors.muted2} />

            <Text style={styles.label}>Category</Text>
            <TextInput accessibilityLabel="Category" style={styles.input} value={category} onChangeText={setCategory} placeholder="e.g. Electronics" placeholderTextColor={colors.muted2} />

            <Text style={styles.label}>Description</Text>
            <TextInput accessibilityLabel="Description" style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} multiline placeholderTextColor={colors.muted2} />

            <Text style={styles.label}>Price</Text>
            <TextInput accessibilityLabel="Price" style={styles.input} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.muted2} />

            <View style={styles.serviceRow}>
              <Text style={styles.label}>This is a service (no stock count)</Text>
              <Switch value={isService} onValueChange={setIsService} trackColor={{ true: colors.teal }} disabled={!!product} />
            </View>

            {!isService ? (
              <>
                <Text style={styles.label}>Stock</Text>
                <TextInput accessibilityLabel="Stock" style={styles.input} value={stock} onChangeText={setStock} keyboardType="number-pad" />
              </>
            ) : null}

            {linkedProduct ? <CanonicalLinkSection product={linkedProduct} onLinked={setLinkedProduct} /> : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.formActions}>
              <Button label="Cancel" onPress={onClose} variant="ghost" style={{ flex: 1 }} disabled={isPending} />
              <Button
                label={product ? 'Save Changes' : 'Create Product'}
                onPress={() => (product ? update.mutate() : create.mutate())}
                disabled={!canSubmit || isPending}
                loading={isPending}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  newButton: {
    margin: spacing[5],
    marginBottom: 0,
    backgroundColor: colors.goldSoft,
    borderRadius: radius.md,
    paddingVertical: spacing[3],
    alignItems: 'center',
  },
  newButtonText: {
    color: colors.goldStrong,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontSize: fontSize.base,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  stock: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing[5],
    marginTop: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing[3],
  },
  actionText: {
    color: colors.tealStrong,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
  actionDanger: {
    color: colors.dangerStrong,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(27, 23, 18, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing[6],
    maxHeight: '88%',
  },
  sheetTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
    marginTop: spacing[3],
    marginBottom: spacing[1],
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
  textArea: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  serviceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[4],
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  canonicalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  canonicalAction: {
    color: colors.tealStrong,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  formActions: {
    flexDirection: 'row',
    gap: spacing[3],
    marginTop: spacing[6],
    marginBottom: spacing[2],
  },
});
