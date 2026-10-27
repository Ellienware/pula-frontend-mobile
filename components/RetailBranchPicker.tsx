import { useQuery } from '@tanstack/react-query';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { branchApi } from '../services/branchApi';
import { formatMoney } from './MoneyDisplay';

/**
 * Lets a customer buying from a NON-FOOD seller that has branches choose which branch fills the order. Renders nothing when the seller has no
 * branches (or is a food business). "No specific branch" keeps the original behaviour. The server re-validates branch, price and stock at checkout.
 */
export function RetailBranchPicker({ businessId, items, value, onChange }: {
  businessId: string;
  items: { productId: string; quantity: number }[];
  value: string;
  /** Also reports the total shown for that branch, so checkout can send it for the server to verify. */
  onChange: (branchId: string, total: number | null) => void;
}) {
  const key = JSON.stringify(items);
  const q = useQuery({ queryKey: ['branch-check', businessId, key], queryFn: () => branchApi.check(businessId, items), retry: false });
  const options = q.data ?? [];
  useEffect(() => {
    if (value && !options.some((o) => o.branchId === value && o.canFulfil)) onChange('', null);
  }, [options, value, onChange]);
  if (options.length === 0) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Which branch should fill this order?</Text>
      <Pressable accessibilityRole="button" style={[styles.row, value === '' && styles.rowOn]} onPress={() => onChange('', null)}>
        <Text style={styles.label}>No specific branch (seller's main stock)</Text>
      </Pressable>
      {options.map((o) => (
        <Pressable accessibilityRole="button" key={o.branchId} disabled={!o.canFulfil} onPress={() => onChange(o.branchId, o.total)}
          style={[styles.row, value === o.branchId && styles.rowOn, !o.canFulfil && { opacity: 0.55 }]}>
          <Text style={styles.label}>
            {o.branchName}{o.suburb || o.city ? ` — ${[o.suburb, o.city].filter(Boolean).join(', ')}` : ''}
            {o.canFulfil && o.total != null && o.currency ? ` · ${formatMoney(o.total, o.currency)}` : ''}
            {!o.canFulfil && o.problems.length > 0 ? ` · ${o.problems[0]}` : ''}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: spacing[3], gap: spacing[2] },
  title: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  row: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[2] },
  rowOn: { borderColor: colors.goldStrong, backgroundColor: colors.goldSoft },
  label: { fontSize: fontSize.sm, color: colors.ink },
});
