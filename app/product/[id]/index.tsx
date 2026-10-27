import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Avatar, Badge } from '../../../components/Card';
import { MoneyDisplay } from '../../../components/MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { ApiError, NetworkError } from '../../../lib/apiClient';
import { resolveImageUrl } from '../../../lib/imageUrl';
import { marketApi } from '../../../services/marketApi';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['product', id], queryFn: () => marketApi.product(id) });
  const [addedMessage, setAddedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [writingReview, setWritingReview] = useState(false);

  const reviewsQuery = useQuery({ queryKey: ['reviews', 'PRODUCT', id], queryFn: () => marketApi.reviews({ targetType: 'PRODUCT', targetId: id }) });
  const myOrdersQuery = useQuery({ queryKey: ['orders-mine'], queryFn: () => marketApi.myOrders() });

  // A review requires a completed order that actually contained this
  // product — the backend enforces "verified purchase" reviews, so this
  // finds an eligible orderId rather than letting the person type one in.
  const eligibleOrder = useMemo(() => {
    const orders = myOrdersQuery.data?.content ?? [];
    return orders.find((o) => o.status === 'COMPLETED' && o.items.some((i) => i.productId === id));
  }, [myOrdersQuery.data, id]);

  const addToCart = useMutation({
    mutationFn: () => marketApi.addToCart({ productId: id, quantity: 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      setAddedMessage('Added to cart');
      setError(null);
      setTimeout(() => setAddedMessage(null), 2000);
    },
    onError: (err) => {
      if (err instanceof ApiError || err instanceof NetworkError) setError(err.message);
      else setError('Could not add this to your cart.');
    },
  });

  if (query.isLoading) return <LoadingState label="Loading product…" />;
  if (query.isError || !query.data) return <ErrorState message="We couldn't load this product." onRetry={query.refetch} error={query.error} />;

  const product = query.data;
  const outOfStock = product.status === 'OUT_OF_STOCK' || (!product.isService && product.stock <= 0);

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: product.name, headerStyle: { backgroundColor: colors.paper } }} />

      <View style={styles.imageWrap}>
        {product.imageUrls?.[0] ? (
          <Image source={{ uri: resolveImageUrl(product.imageUrls[0]) }} style={styles.image} resizeMode="cover" />
        ) : (
          <View style={[styles.image, styles.imagePlaceholder]}>
            <Text style={styles.imagePlaceholderText}>{product.name.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}
      </View>

      <Text style={styles.name}>{product.name}</Text>
      <MoneyDisplay amount={product.price} currency={product.currency} size="xl" />
      <Pressable accessibilityRole="button" onPress={() => router.push(`/business/${product.businessId}`)}>
        <Text style={styles.seller}>Sold by {product.businessName} ›</Text>
      </Pressable>

      <View style={styles.badgeRow}>
        <Badge label={product.category} fg={colors.tealStrong} bg={colors.tealSoft} />
        {outOfStock ? <Badge label="Out of stock" fg={colors.dangerStrong} bg={colors.dangerSoft} /> : null}
        {product.ratingCount > 0 ? (
          <Badge label={`★ ${product.ratingAverage.toFixed(1)} (${product.ratingCount})`} fg={colors.warning} bg={colors.warningSoft} />
        ) : null}
      </View>

      {product.description ? <Text style={styles.description}>{product.description}</Text> : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {addedMessage ? <Text style={styles.success}>{addedMessage}</Text> : null}

      <Button
        label={outOfStock ? 'Out of Stock' : 'Add to Cart'}
        onPress={() => addToCart.mutate()}
        disabled={outOfStock}
        loading={addToCart.isPending}
        fullWidth
        size="lg"
        style={{ marginTop: spacing[6] }}
      />

      {product.matchClassification === 'EXACT_MATCH' && product.canonicalProductId ? (
        <PriceComparisonSection canonicalProductId={product.canonicalProductId} currentProductId={product.id} />
      ) : null}

      <View style={styles.reviewsHeaderRow}>
        <Text style={styles.reviewsTitle}>Reviews</Text>
        {eligibleOrder ? (
          <Pressable accessibilityRole="button" onPress={() => setWritingReview(true)}>
            <Text style={styles.writeReviewLink}>Write a review</Text>
          </Pressable>
        ) : null}
      </View>

      {reviewsQuery.isLoading ? (
        <LoadingState label="Loading reviews…" />
      ) : (reviewsQuery.data?.content ?? []).length === 0 ? (
        <Text style={styles.noReviews}>No reviews yet.</Text>
      ) : (
        <View style={{ gap: spacing[3] }}>
          {(reviewsQuery.data?.content ?? []).map((r) => (
            <View key={r.id} style={styles.reviewRow}>
              <Avatar name={r.authorName} size={32} />
              <View style={{ marginLeft: spacing[3], flex: 1 }}>
                <View style={styles.reviewMetaRow}>
                  <Text style={styles.reviewAuthor}>{r.authorName}</Text>
                  <Text style={styles.reviewStars}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</Text>
                </View>
                {r.text ? <Text style={styles.reviewText}>{r.text}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      )}

      {writingReview && eligibleOrder ? (
        <WriteReviewModal productId={id} orderId={eligibleOrder.id} onClose={() => setWritingReview(false)} />
      ) : null}
    </ScrollView>
  );
}

function WriteReviewModal({ productId, orderId, onClose }: { productId: string; orderId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => marketApi.createReview({ targetType: 'PRODUCT', targetId: productId, orderId, rating, text: text.trim() || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews', 'PRODUCT', productId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not submit your review.'),
  });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Write a Review</Text>

          <View style={styles.starPickerRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable accessibilityRole="button" key={star} onPress={() => setRating(star)}>
                <Text style={styles.starPickerGlyph}>{star <= rating ? '★' : '☆'}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput accessibilityLabel="What did you think? (optional)"
            style={styles.reviewInput}
            value={text}
            onChangeText={setText}
            placeholder="What did you think? (optional)"
            placeholderTextColor={colors.muted2}
            multiline
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.formActions}>
            <Button label="Cancel" onPress={onClose} variant="ghost" style={{ flex: 1 }} disabled={submit.isPending} />
            <Button label="Submit" onPress={() => submit.mutate()} loading={submit.isPending} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Only ever renders EXACT_MATCH prices — see PriceComparisonService.java's
 * javadoc for why this app never guesses at product matches. Hidden
 * entirely when there's nothing to compare against (0 or 1 sellers).
 */
function PriceComparisonSection({ canonicalProductId, currentProductId }: { canonicalProductId: string; currentProductId: string }) {
  const query = useQuery({
    queryKey: ['price-comparison', canonicalProductId],
    queryFn: () => marketApi.priceComparison(canonicalProductId),
  });

  if (query.isLoading || !query.data || query.data.exactMatches.length <= 1) return null;

  return (
    <View style={styles.compareSection}>
      <Text style={styles.reviewsTitle}>Compare prices</Text>
      <Text style={styles.compareSubtitle}>Other sellers with the exact same product.</Text>
      {query.data.exactMatches.map((entry) => {
        const isCurrent = entry.productId === currentProductId;
        return (
          <Pressable accessibilityRole="button"
            key={entry.productId}
            style={[styles.compareRow, isCurrent && styles.compareRowCurrent]}
            disabled={isCurrent}
            onPress={() => router.push(`/product/${entry.productId}`)}
          >
            <Text style={styles.compareBusinessName}>
              {entry.businessName}
              {isCurrent ? ' (this listing)' : ''}
            </Text>
            {entry.available ? (
              <MoneyDisplay amount={entry.price} currency={entry.currency} style={styles.comparePrice} />
            ) : (
              <Text style={styles.compareUnavailable}>
                <MoneyDisplay amount={entry.price} currency={entry.currency} /> · unavailable
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  imageWrap: {
    aspectRatio: 1.2,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.cardSunken,
    marginBottom: spacing[4],
  },
  image: { width: '100%', height: '100%' },
  imagePlaceholder: { alignItems: 'center', justifyContent: 'center' },
  imagePlaceholderText: { fontSize: 48, color: colors.muted2, fontWeight: '700' },
  name: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[1],
  },
  seller: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: spacing[1],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[3],
  },
  description: {
    fontSize: fontSize.base,
    color: colors.ink,
    marginTop: spacing[4],
    lineHeight: 22,
  },
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  success: {
    color: colors.successStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
    fontWeight: '600',
  },
  reviewsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[8],
    marginBottom: spacing[3],
  },
  reviewsTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
  },
  compareSection: {
    marginTop: spacing[6],
    marginBottom: spacing[6],
  },
  compareSubtitle: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing[3],
  },
  compareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  compareRowCurrent: {
    backgroundColor: colors.goldSoft,
  },
  compareBusinessName: {
    fontSize: fontSize.sm,
    color: colors.ink,
    flex: 1,
  },
  comparePrice: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.ink,
  },
  compareUnavailable: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  writeReviewLink: {
    color: colors.tealStrong,
    fontWeight: '700',
    fontSize: fontSize.sm,
  },
  noReviews: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  reviewRow: {
    flexDirection: 'row',
  },
  reviewMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewAuthor: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.ink,
  },
  reviewStars: {
    color: colors.warning,
    fontSize: fontSize.sm,
  },
  reviewText: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: 2,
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
  },
  sheetTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[4],
  },
  starPickerRow: {
    flexDirection: 'row',
    gap: spacing[2],
    justifyContent: 'center',
    marginBottom: spacing[4],
  },
  starPickerGlyph: {
    fontSize: 36,
    color: colors.warning,
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    paddingVertical: 12,
    fontSize: fontSize.base,
    backgroundColor: colors.paper,
    color: colors.ink,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  formActions: {
    flexDirection: 'row',
    gap: spacing[3],
    marginTop: spacing[6],
  },
});
