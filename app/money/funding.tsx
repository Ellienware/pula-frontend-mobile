import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { fundingApi } from '../../services/fundingApi';

/**
 * PULA Funding Readiness (mobile). A preparation checklist from the business's own records.
 * NOT a credit score; never says a business will or won't be funded.
 */
export default function FundingReadinessScreen() {
  const q = useQuery({ queryKey: ['funding-readiness'], queryFn: () => fundingApi.readiness() });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Funding readiness', headerStyle: { backgroundColor: colors.paper } }} />
      {q.isLoading ? <LoadingState label="Loading…" /> :
        q.isError || !q.data ? <ErrorState message="Could not load funding readiness." onRetry={q.refetch} error={q.error} /> : (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>{q.data.businessName}</Text>
            <Text style={styles.muted}>{q.data.metCount} of {q.data.totalCount} records in place · {q.data.periodFrom} to {q.data.periodTo}</Text>
            {q.data.items.map((i) => (
              <View key={i.key} style={styles.item}>
                <Text style={[styles.mark, { color: i.met ? colors.success : colors.muted2 }]}>{i.met ? '✓' : '○'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemLabel}>{i.label}</Text>
                  <Text style={styles.muted}>{i.detail}</Text>
                </View>
              </View>
            ))}
          </View>
          {q.data.missingInformation.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.heading}>Missing information</Text>
              {q.data.missingInformation.map((m) => <Text key={m} style={styles.bullet}>• {m}</Text>)}
            </View>
          )}
          {q.data.recommendedPreparation.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.heading}>Recommended preparation</Text>
              {q.data.recommendedPreparation.map((m) => <Text key={m} style={styles.bullet}>• {m}</Text>)}
            </View>
          )}
          <Text style={styles.muted}>{q.data.disclaimer}</Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], gap: spacing[4], paddingBottom: spacing[16] },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  title: { fontSize: fontSize.md, fontWeight: '800', color: colors.ink },
  heading: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  item: { flexDirection: 'row', gap: spacing[3], paddingVertical: spacing[2], borderBottomWidth: 1, borderBottomColor: colors.line },
  mark: { fontSize: fontSize.md, fontWeight: '800', width: 22, textAlign: 'center' },
  itemLabel: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink },
  bullet: { fontSize: fontSize.sm, color: colors.ink },
});
