import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../constants/theme';
import { branchApi } from '../services/branchApi';
import { Card } from './Card';

/** Customer-facing list of a seller's active branches. Only what the business entered for customers; nothing is verified by PULA. */
export function PublicBranchDirectory({ businessId }: { businessId: string }) {
  const q = useQuery({ queryKey: ['branch-directory', businessId], queryFn: () => branchApi.directory(businessId), retry: false });
  if (!q.data || q.data.length === 0) return null;
  return (
    <Card>
      <Text style={styles.title}>Branches</Text>
      {q.data.map((b) => (
        <View key={b.id} style={styles.item}>
          <Text style={styles.name}>{b.name}{b.temporarilyClosed ? ' (temporarily closed)' : ''}</Text>
          <Text style={styles.muted}>{[b.address, b.suburb, b.city, b.province, b.postalCode].filter(Boolean).join(', ') || 'Address not provided'}</Text>
          {b.phone && <Pressable accessibilityRole="button" onPress={() => Linking.openURL(`tel:${b.phone}`)}><Text style={styles.link}>Call {b.phone}</Text></Pressable>}
          {b.operatingHours.length > 0 && <Text style={styles.muted}>{b.operatingHours.join(' · ')}</Text>}
          {b.brandName && <Text style={styles.muted}>{b.brandName}{b.operatingModel === 'FRANCHISED' ? ` · independently operated${b.operatorName ? ` by ${b.operatorName}` : ''}` : ''}</Text>}
        </View>
      ))}
      <Text style={styles.muted}>Branch details are supplied by the seller and have not been verified by PULA.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  name: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  link: { fontSize: fontSize.sm, color: colors.goldStrong },
  item: { gap: spacing[1], borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing[2], marginTop: spacing[2] },
});
