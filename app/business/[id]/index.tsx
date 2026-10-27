import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../../components/Button';
import { Avatar, Badge, Card } from '../../../components/Card';
import { ProductCard } from '../../../components/ListCards';
import { PublicBranchDirectory } from '../../../components/PublicBranchDirectory';
import { ErrorState, LoadingState } from '../../../components/States';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { ApiError, NetworkError } from '../../../lib/apiClient';
import { BUSINESS_TYPE_LABELS } from '../../../lib/marketLabels';
import { marketApi } from '../../../services/marketApi';
import { Icon } from '../../../components/Icon';

export default function BusinessDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const businessQuery = useQuery({ queryKey: ['business', id], queryFn: () => marketApi.business(id) });
  const productsQuery = useQuery({ queryKey: ['business-products', id], queryFn: () => marketApi.businessProducts(id) });
  const reviewsQuery = useQuery({ queryKey: ['reviews', 'BUSINESS', id], queryFn: () => marketApi.reviews({ targetType: 'BUSINESS', targetId: id }) });
  const myOrdersQuery = useQuery({ queryKey: ['orders-mine'], queryFn: () => marketApi.myOrders() });

  const [writingReview, setWritingReview] = useState(false);

  // A business-level review still requires a real completed order with that
  // business — same verified-purchase rule as product reviews, just scoped
  // to the business rather than one specific product.
  const eligibleOrder = useMemo(() => {
    const orders = myOrdersQuery.data?.content ?? [];
    return orders.find((o) => o.status === 'COMPLETED' && o.businessId === id);
  }, [myOrdersQuery.data, id]);

  if (businessQuery.isLoading) return <LoadingState label="Loading business…" />;
  if (businessQuery.isError || !businessQuery.data) {
    return <ErrorState message="We couldn't load this business." onRetry={businessQuery.refetch} error={businessQuery.error} />;
  }

  const business = businessQuery.data;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: business.name, headerStyle: { backgroundColor: colors.paper } }} />

      <Card style={{ marginBottom: spacing[4] }}>
        <View style={styles.headerRow}>
          <Text style={styles.name}>{business.name}</Text>
          {!business.active ? <Badge label="Inactive" fg={colors.dangerStrong} bg={colors.dangerSoft} /> : null}
        </View>
        <Badge label={business.category} fg={colors.tealStrong} bg={colors.tealSoft} />
        <Badge label={BUSINESS_TYPE_LABELS[business.businessType]} fg={colors.muted} bg={colors.tealSoft} />
        {business.ratingCount > 0 ? (
          <Text style={styles.rating}>
            ★ {business.ratingAverage.toFixed(1)} ({business.ratingCount} review{business.ratingCount === 1 ? '' : 's'})
          </Text>
        ) : null}
        {business.description ? <Text style={styles.description}>{business.description}</Text> : null}
        {business.location ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="pin" size={16} color={colors.muted} /><Text style={styles.meta}>{business.location}</Text></View> : null}
        {business.contactPhone ? <Text style={styles.meta}>Phone: {business.contactPhone}</Text> : null}
      </Card>

      <Text style={styles.sectionTitle}>Products</Text>
      {productsQuery.isLoading ? (
        <LoadingState />
      ) : (productsQuery.data?.content ?? []).length === 0 ? (
        <Text style={styles.emptyText}>No products listed yet.</Text>
      ) : (
        <View style={styles.productsGrid}>
          {(productsQuery.data?.content ?? []).map((p) => (
            <ProductCard key={p.id} product={p} onPress={() => router.push(`/product/${p.id}`)} />
          ))}
        </View>
      )}

      <View style={styles.reviewsHeaderRow}>
        <Text style={styles.sectionTitle}>Reviews</Text>
        {eligibleOrder ? (
          <Pressable accessibilityRole="button" onPress={() => setWritingReview(true)}>
            <Text style={styles.writeReviewLink}>Write a review</Text>
          </Pressable>
        ) : null}
      </View>

      {reviewsQuery.isLoading ? (
        <LoadingState />
      ) : (reviewsQuery.data?.content ?? []).length === 0 ? (
        <Text style={styles.emptyText}>No reviews yet.</Text>
      ) : (
        <View style={{ gap: spacing[3] }}>
          {(reviewsQuery.data?.content ?? []).map((r) => (
            <View key={r.id} style={styles.reviewRow}>
              <Avatar name={r.authorName} size={32} />
              <View style={{ marginLeft: spacing[3], flex: 1 }}>
                <View style={styles.reviewMetaRow}>
                  <Text style={styles.reviewAuthor}>{r.authorName}</Text>
                  <Text style={styles.reviewStars}>
                    {'★'.repeat(r.rating)}
                    {'☆'.repeat(5 - r.rating)}
                  </Text>
                </View>
                {r.text ? <Text style={styles.reviewText}>{r.text}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      )}

      <PublicBranchDirectory businessId={id} />

      {writingReview && eligibleOrder ? (
        <WriteBusinessReviewModal businessId={id} orderId={eligibleOrder.id} onClose={() => setWritingReview(false)} />
      ) : null}
    </ScrollView>
  );
}

function WriteBusinessReviewModal({ businessId, orderId, onClose }: { businessId: string; orderId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () => marketApi.createReview({ targetType: 'BUSINESS', targetId: businessId, orderId, rating, text: text.trim() || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews', 'BUSINESS', businessId] });
      queryClient.invalidateQueries({ queryKey: ['business', businessId] });
      onClose();
    },
    onError: (err) => setError(err instanceof ApiError || err instanceof NetworkError ? err.message : 'Could not submit your review.'),
  });

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Review This Business</Text>

          <View style={styles.starPickerRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable accessibilityRole="button" key={star} onPress={() => setRating(star)}>
                <Text style={styles.starPickerGlyph}>{star <= rating ? '★' : '☆'}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput accessibilityLabel="How was your experience? (optional)"
            style={styles.reviewInput}
            value={text}
            onChangeText={setText}
            placeholder="How was your experience? (optional)"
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

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], paddingBottom: spacing[16] },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  name: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
    marginRight: spacing[2],
  },
  rating: {
    fontSize: fontSize.sm,
    color: colors.warning,
    fontWeight: '600',
    marginTop: spacing[2],
  },
  description: {
    fontSize: fontSize.sm,
    color: colors.ink,
    marginTop: spacing[3],
    lineHeight: 20,
  },
  meta: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: spacing[2],
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[3],
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
    marginBottom: spacing[6],
  },
  reviewsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  writeReviewLink: {
    color: colors.tealStrong,
    fontWeight: '700',
    fontSize: fontSize.sm,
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
  error: {
    color: colors.dangerStrong,
    fontSize: fontSize.sm,
    marginTop: spacing[3],
  },
  formActions: {
    flexDirection: 'row',
    gap: spacing[3],
    marginTop: spacing[6],
  },
});
