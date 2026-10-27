import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { foodApi } from '../../services/foodApi';
import { marketApi } from '../../services/marketApi';
import type { ProductResponse } from '../../types/api';
import type { FoodDetails } from '../../types/food';
import { Badge, Card } from '../Card';
import { Button } from '../Button';
import { formatMoney } from '../MoneyDisplay';
import { EmptyState, ErrorState, LoadingState } from '../States';

const csv = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
const errText = (e: unknown, fallback: string) => (e instanceof ApiError || e instanceof NetworkError ? e.message : fallback);

/**
 * The menu: sections and dishes. A new dish starts as a draft, so nothing reaches customers until you
 * put it on the menu. "Sold out" hides a dish instantly without deleting it. New dishes are created
 * with the normal product form (name and price); details and extras are added here, all optional.
 */
export function MenuManager({ businessId }: { businessId: string }) {
  const queryClient = useQueryClient();
  const products = useQuery({ queryKey: ['food-menu-products', businessId], queryFn: () => marketApi.businessProducts(businessId, { size: 100 }) });
  const categories = useQuery({ queryKey: ['food-categories'], queryFn: foodApi.categories });
  const [newCategory, setNewCategory] = useState('');
  const [editing, setEditing] = useState<ProductResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['food-menu-products', businessId] });
    queryClient.invalidateQueries({ queryKey: ['food-categories'] });
  };
  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setError(null); refresh(); },
    onError: (e) => setError(errText(e, "That didn't work")),
  });

  if (products.isLoading) return <LoadingState label="Loading your menu…" />;
  if (products.isError || !products.data) return <ErrorState message="We couldn't load your menu." onRetry={products.refetch} error={products.error} />;
  const items = products.data.content.filter((p) => p.status !== 'ARCHIVED');

  return (
    <View style={{ gap: spacing[4] }}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Card style={{ gap: spacing[2] }}>
        <Text style={styles.heading}>Menu sections</Text>
        <View style={styles.chipRow}>
          {(categories.data ?? []).map((c) => (
            <Pressable accessibilityRole="button" key={c.id} style={styles.chip} onPress={() => run.mutate(() => foodApi.deleteCategory(c.id))} accessibilityLabel={`Remove section ${c.name}`}>
              <Text style={styles.chipText}>{c.name}  ×</Text>
            </Pressable>
          ))}
          {(categories.data ?? []).length === 0 ? <Text style={styles.muted}>e.g. Breakfast, Kota, Chicken, Beef, Sides, Drinks</Text> : null}
        </View>
        <TextInput accessibilityLabel="New section" style={styles.input} value={newCategory} onChangeText={setNewCategory} placeholder="New section" placeholderTextColor={colors.muted2} />
        <Button label="Add section" disabled={!newCategory.trim()} variant="secondary"
          onPress={() => { run.mutate(() => foodApi.createCategory(newCategory.trim(), (categories.data ?? []).length)); setNewCategory(''); }} />
      </Card>

      <View style={styles.rowBetween}>
        <Text style={styles.heading}>Dishes</Text>
        <Button label="+ Add dish" onPress={() => router.push('/seller/products')} />
      </View>
      {items.length === 0 ? (
        <EmptyState title="Your menu is empty" description="Add your first dish with a name and a price. You can add details later." />
      ) : items.map((p) => (
        <Card key={p.id} style={{ gap: spacing[2] }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{p.name}</Text>
              <Text style={styles.muted}>{formatMoney(p.price, p.currency)}</Text>
            </View>
            <Badge label={p.status === 'ACTIVE' ? 'On the menu' : p.status === 'OUT_OF_STOCK' ? 'Sold out' : 'Draft'}
              fg={p.status === 'ACTIVE' ? colors.successStrong : p.status === 'OUT_OF_STOCK' ? colors.dangerStrong : colors.warning}
              bg={p.status === 'ACTIVE' ? colors.successSoft : p.status === 'OUT_OF_STOCK' ? colors.dangerSoft : colors.warningSoft} />
          </View>
          {p.status === 'ACTIVE' ? (
            <Button label="Mark sold out" variant="secondary" onPress={() => run.mutate(() => marketApi.updateProduct(p.id, { status: 'OUT_OF_STOCK' }))} />
          ) : (
            <Button label={p.status === 'DRAFT' ? 'Put on menu' : 'Back on the menu'} onPress={() => run.mutate(() => marketApi.updateProduct(p.id, { status: 'ACTIVE' }))} />
          )}
          <Button label="Details & extras" variant="ghost" onPress={() => setEditing(p)} />
        </Card>
      ))}

      {editing ? <DishEditor product={editing} onClose={() => { setEditing(null); refresh(); }} /> : null}
    </View>
  );
}

/** Everything a kitchen can say about one dish, all optional — it lets customers compare fairly. */
function DishEditor({ product, onClose }: { product: ProductResponse; onClose: () => void }) {
  const categories = useQuery({ queryKey: ['food-categories'], queryFn: foodApi.categories });
  const details = useQuery({ queryKey: ['food-details', product.id], queryFn: () => foodApi.foodDetails(product.id).catch(() => null as FoodDetails | null) });
  const allGroups = useQuery({ queryKey: ['food-groups'], queryFn: foodApi.modifierGroups });
  const attached = useQuery({ queryKey: ['food-item-groups', product.id], queryFn: () => foodApi.itemModifierGroups(product.id) });
  const queryClient = useQueryClient();

  const [categoryId, setCategoryId] = useState('');
  const [d, setD] = useState({ foodType: '', protein: '', starch: '', portionSize: '', portionDescription: '', prep: '', portions: '', sides: '', allergens: '' });
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const v = details.data;
    if (v) {
      setD({ foodType: v.foodType ?? '', protein: v.protein ?? '', starch: v.starch ?? '', portionSize: v.portionSize ?? '',
        portionDescription: v.portionDescription ?? '', prep: v.prepTimeMinutes != null ? String(v.prepTimeMinutes) : '',
        portions: v.dailyQuantity != null ? String(v.dailyQuantity) : '', sides: v.sides.join(', '), allergens: v.allergens.join(', ') });
    }
  }, [details.data]);

  const save = useMutation({
    mutationFn: async () => {
      await foodApi.saveFoodDetails(product.id, {
        foodType: d.foodType || null, protein: d.protein || null, starch: d.starch || null, portionSize: d.portionSize || null,
        portionDescription: d.portionDescription || null, prepTimeMinutes: d.prep ? Number(d.prep) : null,
        dailyQuantity: d.portions ? Number(d.portions) : null, sides: csv(d.sides), allergens: csv(d.allergens),
      });
      await foodApi.assignCategory(product.id, categoryId || null);
    },
    onSuccess: () => setMessage('Dish saved'),
    onError: (e) => setMessage(errText(e, 'Could not save')),
  });
  const toggle = useMutation({
    mutationFn: (v: { groupId: string; on: boolean }) => (v.on ? foodApi.attachGroup(product.id, v.groupId) : foodApi.detachGroup(product.id, v.groupId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['food-item-groups', product.id] }),
    onError: (e) => setMessage(errText(e, 'Could not update extras')),
  });
  const attachedIds = new Set((attached.data ?? []).map((g) => g.id));

  const field = (label: string, key: keyof typeof d, placeholder?: string, numeric = false) => (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} value={d[key]} onChangeText={(v: string) => setD({ ...d, [key]: v })} placeholder={placeholder}
        placeholderTextColor={colors.muted2} keyboardType={numeric ? 'numeric' : 'default'} />
    </View>
  );

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: spacing[5], gap: spacing[3], paddingBottom: spacing[16] }} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{product.name}</Text>
        <Text style={styles.muted}>What's in this meal? Everything below is optional, but it helps customers compare fairly.</Text>

        <Text style={styles.label}>Menu section</Text>
        <View style={styles.chipRow}>
          <Pressable accessibilityRole="button" style={[styles.chip, categoryId === '' && styles.chipOn]} onPress={() => setCategoryId('')}><Text style={styles.chipText}>None</Text></Pressable>
          {(categories.data ?? []).map((c) => (
            <Pressable accessibilityRole="button" key={c.id} style={[styles.chip, categoryId === c.id && styles.chipOn]} onPress={() => setCategoryId(c.id)}><Text style={styles.chipText}>{c.name}</Text></Pressable>
          ))}
        </View>
        {field('Style of dish', 'foodType', 'stew, kota, burger…')}
        {field('Main protein', 'protein', 'beef, chicken…')}
        {field('Starch', 'starch', 'pap, chips, rice…')}
        <Text style={styles.label}>Portion size</Text>
        <View style={styles.chipRow}>
          {[['', 'Not stated'], ['SMALL', 'Small'], ['REGULAR', 'Regular'], ['LARGE', 'Large']].map(([v, t]) => (
            <Pressable accessibilityRole="button" key={v || 'none'} style={[styles.chip, d.portionSize === v && styles.chipOn]} onPress={() => setD({ ...d, portionSize: v })}><Text style={styles.chipText}>{t}</Text></Pressable>
          ))}
        </View>
        {field('Describe the portion', 'portionDescription', 'e.g. 2 pieces of chicken and a scoop of pap')}
        {field('Sides included (comma separated)', 'sides', 'spinach, salad')}
        {field('Allergens', 'allergens', 'gluten, milk, eggs')}
        {field('Prep time (min)', 'prep', '', true)}
        {field('Portions left (optional)', 'portions', '', true)}
        <Button label="Save dish" onPress={() => save.mutate()} loading={save.isPending} fullWidth />
        {message ? <Text style={styles.muted}>{message}</Text> : null}

        <Text style={styles.heading}>Extras and sides</Text>
        {(allGroups.data ?? []).length === 0 ? <Text style={styles.muted}>Create groups in the Extras tab first.</Text> : null}
        {(allGroups.data ?? []).map((g) => (
          <Pressable key={g.id} style={[styles.option, attachedIds.has(g.id) && styles.optionOn]} onPress={() => toggle.mutate({ groupId: g.id, on: !attachedIds.has(g.id) })}
            accessibilityRole="checkbox" accessibilityState={{ checked: attachedIds.has(g.id) }}>
            <Text style={styles.name}>{attachedIds.has(g.id) ? '☑ ' : '☐ '}{g.name}</Text>
            <Text style={styles.muted}>{g.modifiers.length} choice{g.modifiers.length === 1 ? '' : 's'}</Text>
          </Pressable>
        ))}
        <Button label="Done" onPress={onClose} variant="secondary" fullWidth />
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.ink },
  name: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  label: { fontSize: fontSize.xs, fontWeight: '600', color: colors.muted },
  muted: { fontSize: fontSize.xs, color: colors.muted },
  error: { fontSize: fontSize.sm, color: colors.dangerStrong },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing[3], paddingVertical: spacing[2], fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.card },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: 6, backgroundColor: colors.card },
  chipOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  chipText: { fontSize: fontSize.sm, color: colors.ink },
  option: { padding: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, gap: 2 },
  optionOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[3] },
});
