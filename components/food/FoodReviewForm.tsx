import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { marketApi } from '../../services/marketApi';
import type { CreateReviewRequest, OrderResponse } from '../../types/api';
import { Button } from '../Button';
import { Card } from '../Card';

type Dim = 'taste' | 'portionSize' | 'valueForMoney' | 'foodQuality' | 'packaging' | 'deliveryExperience';
const FOOD_DIMS: { key: Dim; label: string }[] = [
  { key: 'taste', label: 'Taste' }, { key: 'portionSize', label: 'Portion size' }, { key: 'valueForMoney', label: 'Value for money' },
  { key: 'foodQuality', label: 'Food quality' }, { key: 'packaging', label: 'Packaging' },
];

function Stars({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <View style={styles.stars} accessibilityRole="adjustable" accessibilityLabel={`${label}: ${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => onChange(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}>
          <Text style={[styles.star, n <= value && styles.starOn]}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Review the restaurant and (optionally) each dish after a completed order. Only the customer who
 * completed the order can review it, once per order and item; the server enforces both and marks the
 * review "Verified PULA order". Detailed ratings are optional.
 */
export function FoodReviewForm({ order, delivered }: { order: OrderResponse; delivered: boolean }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [dims, setDims] = useState<Partial<Record<Dim, number>>>({});
  const [itemRatings, setItemRatings] = useState<Record<string, number>>({});
  const [showDetails, setShowDetails] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: async () => {
      const restaurant: CreateReviewRequest = { targetType: 'BUSINESS', targetId: order.businessId, orderId: order.id, rating, text: text.trim() || undefined, ...dims };
      await marketApi.createReview(restaurant);
      for (const [productId, r] of Object.entries(itemRatings)) {
        await marketApi.createReview({ targetType: 'PRODUCT', targetId: productId, orderId: order.id, rating: r });
      }
    },
    onSuccess: () => {
      setDone(true);
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['review-summary'] });
    },
    onError: (e) => {
      const msg = e instanceof ApiError || e instanceof NetworkError ? e.message : 'Could not save your review';
      if (/already reviewed/i.test(msg)) setDone(true);
      else setError(msg);
    },
  });

  if (done) return <Text style={styles.muted}>You've reviewed this order. Thank you!</Text>;
  const dimList = delivered ? [...FOOD_DIMS, { key: 'deliveryExperience' as Dim, label: 'Delivery experience (about the delivery, not the food)' }] : FOOD_DIMS;

  return (
    <Card style={{ gap: spacing[3] }}>
      <Text style={styles.title}>How was it?</Text>
      <Text style={styles.muted}>Your review is shown as a verified PULA order.</Text>
      <View style={styles.row}><Text style={styles.name}>{order.businessName}</Text><Stars value={rating} onChange={setRating} label="Restaurant" /></View>
      {order.items.length > 0 ? <Text style={styles.muted}>Rate individual dishes (optional)</Text> : null}
      {order.items.map((i) => (
        <View key={i.productId} style={styles.row}>
          <Text style={[styles.fact, { flex: 1 }]}>{i.productName}</Text>
          <Stars value={itemRatings[i.productId] ?? 0} onChange={(v) => setItemRatings({ ...itemRatings, [i.productId]: v })} label={i.productName} />
        </View>
      ))}
      <Pressable onPress={() => setShowDetails((v) => !v)} accessibilityRole="button">
        <Text style={styles.link}>{showDetails ? 'Hide detailed ratings' : 'Add detailed ratings (optional)'}</Text>
      </Pressable>
      {showDetails ? dimList.map((d) => (
        <View key={d.key} style={styles.row}>
          <Text style={[styles.fact, { flex: 1 }]}>{d.label}</Text>
          <Stars value={dims[d.key] ?? 0} onChange={(v) => setDims({ ...dims, [d.key]: v })} label={d.label} />
        </View>
      )) : null}
      <TextInput accessibilityLabel="Comment (optional)" style={styles.input} value={text} onChangeText={setText} multiline placeholder="Comment (optional)" placeholderTextColor={colors.muted2} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Submit review" onPress={() => submit.mutate()} loading={submit.isPending} fullWidth />
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink },
  name: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink, flex: 1 },
  fact: { fontSize: fontSize.sm, color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  link: { fontSize: fontSize.sm, color: colors.goldStrong, fontWeight: '600' },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[3] },
  stars: { flexDirection: 'row', gap: 4 },
  star: { fontSize: 26, color: colors.lineStrong },
  starOn: { color: colors.goldStrong },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, padding: spacing[3], minHeight: 70, fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
});
