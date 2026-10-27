import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../components/States';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { marketApi } from '../../services/marketApi';
import type { CatalogueImportResult } from '../../types/api';

const EXAMPLE = 'name,sku,category,packSize,moq,pricePerPack,availableStock\nWhite Sugar 2kg,SUG-2,Groceries,6,2,120.50,40';

/**
 * Supplier wholesale catalogue. Import by pasting CSV text (no file-picker dependency needed):
 * up to 500 rows; rows with an existing SKU update that product; bad rows are reported and skipped.
 */
export default function SupplierCatalogueScreen() {
  const qc = useQueryClient();
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState<CatalogueImportResult | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['my-wholesale-products'], queryFn: () => marketApi.myWholesaleProducts() });
  const run = useMutation({
    mutationFn: () => marketApi.importCatalogueCsv(csv),
    onSuccess: (r) => { setResult(r); setMsg(null); qc.invalidateQueries({ queryKey: ['my-wholesale-products'] }); },
    onError: (e) => setMsg(e instanceof Error ? e.message : 'Import failed. Check your connection and try again.'),
  });

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Wholesale catalogue', headerStyle: { backgroundColor: colors.paper } }} />
      <View style={styles.card}>
        <Text style={styles.heading}>Import catalogue (paste CSV)</Text>
        <Text style={styles.muted}>Header row: name, packSize, moq, pricePerPack, availableStock (required); sku, category, description (optional).</Text>
        <TextInput accessibilityLabel="Catalogue CSV" style={[styles.input, { minHeight: 120 }]} value={csv} onChangeText={setCsv} multiline
          placeholder={EXAMPLE} placeholderTextColor={colors.muted2} autoCapitalize="none" autoCorrect={false} />
        <Pressable accessibilityRole="button" style={[styles.btn, (!csv.trim() || run.isPending) && { opacity: 0.5 }]} disabled={!csv.trim() || run.isPending} onPress={() => run.mutate()}>
          <Text style={styles.btnText}>{run.isPending ? 'Importing…' : 'Import'}</Text>
        </Pressable>
        {msg && <Text style={styles.err}>{msg}</Text>}
        {result && (
          <View>
            <Text style={styles.body}>Added {result.created}, updated {result.updated}{result.errors.length ? `, ${result.errors.length} row(s) skipped` : ''}.</Text>
            {result.errors.slice(0, 10).map((r) => <Text key={r.row} style={styles.muted}>Row {r.row}: {r.message}</Text>)}
          </View>
        )}
      </View>

      <Text style={styles.heading}>Your products</Text>
      {q.isLoading ? <LoadingState label="Loading…" /> :
        q.isError ? <ErrorState message="Could not load your catalogue. Your business needs the supplier capability." onRetry={q.refetch} error={q.error} /> :
        (q.data?.content ?? []).length === 0 ? <Text style={styles.muted}>No wholesale products yet.</Text> :
        (q.data?.content ?? []).map((p) => (
          <View key={p.id} style={styles.card}>
            <Text style={styles.heading}>{p.name}{p.sku ? ` · ${p.sku}` : ''}</Text>
            <Text style={styles.muted}>Pack of {p.packSize} · MOQ {p.moq} · R{p.pricePerPack} · {p.availableStock} in stock{p.active ? '' : ' · inactive'}</Text>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], gap: spacing[4], paddingBottom: spacing[16] },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[4], gap: spacing[2] },
  heading: { fontSize: fontSize.sm, fontWeight: '700', color: colors.ink },
  body: { fontSize: fontSize.sm, color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  err: { fontSize: fontSize.xs, color: colors.dangerStrong },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3], color: colors.ink, fontSize: fontSize.sm, textAlignVertical: 'top' },
  btn: { backgroundColor: colors.success, borderRadius: radius.md, padding: spacing[3], alignItems: 'center' },
  btnText: { color: colors.card, fontWeight: '700' },
});
