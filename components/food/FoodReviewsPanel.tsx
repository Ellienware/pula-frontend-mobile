import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../constants/theme';
import { marketApi } from '../../services/marketApi';
import { foodApi } from '../../services/foodApi';
import { Card } from '../Card';

/**
 * PULA reviews for a restaurant or a dish. Every review shown comes from a completed PULA order and
 * is labelled so. External reviews (Google, Facebook, other apps) are never mixed in.
 */
export function FoodReviewsPanel({ targetType, targetId }: { targetType: 'BUSINESS' | 'PRODUCT'; targetId: string }) {
  const summary = useQuery({ queryKey: ['review-summary', targetType, targetId], queryFn: () => foodApi.reviewSummary(targetType, targetId) });
  const reviews = useQuery({ queryKey: ['reviews', targetType, targetId], queryFn: () => marketApi.reviews({ targetType, targetId }) });

  if (!summary.data || !reviews.data) return null;
  const s = summary.data;
  if (s.overallCount === 0) {
    return <Text style={styles.muted}>No PULA reviews yet. Reviews appear after customers complete an order.</Text>;
  }
  const rated = s.foodDimensions.filter((d) => d.average != null && d.count > 0);
  const delivery = s.deliveryExperience.average != null && s.deliveryExperience.count > 0 ? s.deliveryExperience : null;
  return (
    <View style={{ gap: spacing[2] }}>
      <Text style={styles.head}>
        PULA reviews · ★ {s.overallAverage.toFixed(1)} ({s.overallCount})
      </Text>
      <Text style={styles.muted}>{s.verifiedOrderCount} verified PULA order{s.verifiedOrderCount === 1 ? '' : 's'}</Text>
      {rated.map((d) => (
        <Text key={d.dimension} style={styles.fact}>
          {d.dimension}: {d.average?.toFixed(1)} / 5 ({d.count})
        </Text>
      ))}
      {delivery ? (
        <Text style={styles.muted}>
          Delivery experience (about the delivery, not the food): {delivery.average?.toFixed(1)} / 5 ({delivery.count})
        </Text>
      ) : null}
      {reviews.data.content.slice(0, 5).map((r) => (
        <Card key={r.id} sunken>
          <Text style={styles.author}>{r.authorName} · ★ {r.rating}</Text>
          {r.text ? <Text style={styles.fact}>{r.text}</Text> : null}
          <Text style={styles.muted}>{r.verifiedOrder === false ? 'Not verified' : 'Verified PULA order'}</Text>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  fact: { fontSize: fontSize.sm, color: colors.ink },
  author: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
});
