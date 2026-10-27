import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { marketApi } from '../services/marketApi';
import type { StockPlan } from '../types/api';

/**
 * "I have R5,000 to restock" — a PROPOSAL built by the backend from real listings. Nothing is bought:
 * the owner reviews it, adds it to the stock cart, then checks out and pays as normal.
 */
export function StockPlanPanel() {
  const qc = useQueryClient();
  const [budget, setBudget] = useState('');
  const [plan, setPlan] = useState<StockPlan | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const fail = (e: unknown) => setMsg(e instanceof Error ? e.message : 'Something went wrong. Check your connection and try again.');

  const make = useMutation({ mutationFn: () => marketApi.planStock(Number(budget)), onSuccess: (p) => { setPlan(p); setMsg(null); }, onError: fail });
  const addAll = useMutation({
    mutationFn: async () => {
      for (const l of plan?.lines ?? []) await marketApi.addToStockCart(l.wholesaleProductId, l.quantityPacks);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['stock-cart'] }); setMsg('Added to your stock cart. Review it, choose collection or delivery, then pay.'); },
    onError: fail,
  });

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Plan my restock</Text>
      <TextInput accessibilityLabel="Restock budget" style={styles.input} value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="Budget, e.g. 5000" placeholderTextColor={colors.muted2} />
      <Pressable accessibilityRole="button" style={[styles.btn, !(Number(budget) > 0) && { opacity: 0.5 }]} disabled={!(Number(budget) > 0) || make.isPending} onPress={() => make.mutate()}>
        <Text style={styles.btnText}>{make.isPending ? 'Working…' : 'Suggest a stock cart'}</Text>
      </Pressable>
      {plan && (
        <View style={{ gap: spacing[1] }}>
          {plan.lines.map((l) => (
            <Text key={l.wholesaleProductId} style={styles.body}>{l.quantityPacks}× {l.productName} ({l.supplierName}) — R{l.lineTotal}</Text>
          ))}
          <Text style={styles.strong}>
            Estimated total R{plan.estimatedTotal} · remaining R{plan.remainingBudget}
            {plan.potentialSavings > 0 ? ` · potential saving R${plan.potentialSavings}` : ''}
          </Text>
          {plan.notes.map((n) => <Text key={n} style={styles.muted}>{n}</Text>)}
          {plan.lines.length > 0 && (
            <Pressable accessibilityRole="button" style={styles.btn} disabled={addAll.isPending} onPress={() => addAll.mutate()}>
              <Text style={styles.btnText}>{addAll.isPending ? 'Adding…' : 'Add this plan to my stock cart'}</Text>
            </Pressable>
          )}
        </View>
      )}
      {msg && <Text style={styles.muted}>{msg}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2], marginHorizontal: spacing[5], marginBottom: spacing[3] },
  title: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  body: { fontSize: fontSize.sm, color: colors.ink },
  strong: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3], color: colors.ink, fontSize: fontSize.sm },
  btn: { backgroundColor: colors.success, borderRadius: radius.md, padding: spacing[3], alignItems: 'center' },
  btnText: { color: colors.card, fontWeight: '700' },
});
