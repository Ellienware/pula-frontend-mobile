import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { journeyApi } from '../services/fundingApi';

/** PULA business lifecycle: Start → Build → List → Trade → Get paid → Restock → Deliver → Records → Funding-ready. */
export function JourneyCard() {
  const q = useQuery({ queryKey: ['business-journey'], queryFn: () => journeyApi.get() });
  const j = q.data;
  if (!j) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{j.hasBusiness ? `${j.businessName} — your PULA journey` : 'Start your PULA journey'}</Text>
      <Text style={styles.muted}>{j.doneCount} of {j.stages.length} steps done</Text>
      {j.stages.map((s) => (
        <Pressable key={s.key} style={styles.row} onPress={() => router.push(s.route as never)} accessibilityRole="button">
          <Text style={[styles.mark, { color: s.done ? colors.success : colors.muted2 }]}>{s.done ? '✓' : '○'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, s.key === j.nextStageKey && { fontWeight: '800' }]}>{s.title}</Text>
            <Text style={styles.muted}>{s.description}</Text>
          </View>
        </Pressable>
      ))}
      <Text style={styles.muted}>{j.note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  title: { fontSize: fontSize.md, fontWeight: '800', color: colors.ink },
  row: { flexDirection: 'row', gap: spacing[3], paddingVertical: spacing[1] },
  mark: { width: 22, textAlign: 'center', fontSize: fontSize.md, fontWeight: '800' },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
});
