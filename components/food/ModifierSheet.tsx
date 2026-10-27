import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import type { MenuItem } from '../../types/food';
import { Button } from '../Button';
import { formatMoney } from '../MoneyDisplay';

/**
 * Lets the customer choose a dish's sides/extras. The rules shown here (required, "up to N") are
 * for convenience only — the server re-validates every choice and prices the order itself, so the
 * "each" figure is an estimate and the real total is shown at checkout.
 */
export function ModifierSheet({
  item,
  visible,
  onClose,
  onAdd,
}: {
  item: MenuItem | null;
  visible: boolean;
  onClose: () => void;
  onAdd: (modifierIds: string[], quantity: number) => Promise<void>;
}) {
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const groups = item?.modifierGroups ?? [];

  function toggle(groupId: string, modifierId: string, max: number) {
    setChosen((prev) => {
      const current = prev[groupId] ?? [];
      if (current.includes(modifierId)) return { ...prev, [groupId]: current.filter((m) => m !== modifierId) };
      if (max === 1) return { ...prev, [groupId]: [modifierId] };
      if (current.length >= max) return prev;
      return { ...prev, [groupId]: [...current, modifierId] };
    });
  }

  const problem = useMemo(() => {
    for (const g of groups) {
      if ((chosen[g.id] ?? []).length < g.minSelect) return `Choose at least ${g.minSelect} from ${g.name}`;
    }
    return null;
  }, [groups, chosen]);

  const extra = groups.reduce((sum, g) => {
    const ids = chosen[g.id] ?? [];
    return sum + g.modifiers.filter((m) => ids.includes(m.id)).reduce((s, m) => s + m.priceDelta, 0);
  }, 0);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await onAdd(Object.values(chosen).flat(), quantity);
      setChosen({});
      setQuantity(1);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add to cart');
    } finally {
      setBusy(false);
    }
  }

  if (!item) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={{ gap: spacing[3] }}>
            <Text style={styles.title}>{item.name}</Text>
            {item.description ? <Text style={styles.muted}>{item.description}</Text> : null}
            {groups.map((g) => (
              <View key={g.id} style={{ gap: spacing[2] }}>
                <Text style={styles.groupTitle}>
                  {g.name} <Text style={styles.muted}>{g.required ? 'Required' : 'Optional'}{g.maxSelect > 1 ? ` · up to ${g.maxSelect}` : ''}</Text>
                </Text>
                {g.modifiers.map((m) => {
                  const on = (chosen[g.id] ?? []).includes(m.id);
                  return (
                    <Pressable
                      key={m.id}
                      disabled={!m.available}
                      onPress={() => toggle(g.id, m.id, g.maxSelect)}
                      accessibilityRole={g.maxSelect === 1 ? 'radio' : 'checkbox'}
                      accessibilityState={{ checked: on, disabled: !m.available }}
                      style={[styles.option, on && styles.optionOn, !m.available && { opacity: 0.5 }]}
                    >
                      <Text style={styles.optionText}>{on ? '● ' : '○ '}{m.name}{m.available ? '' : ' (unavailable)'}</Text>
                      <Text style={styles.muted}>{m.priceDelta > 0 ? `+${formatMoney(m.priceDelta, item.currency)}` : 'Free'}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
            <View style={styles.qtyRow}>
              <Text style={styles.groupTitle}>Quantity</Text>
              <View style={styles.qty}>
                <Pressable accessibilityRole="button" style={styles.qtyBtn} onPress={() => setQuantity((q) => Math.max(1, q - 1))}><Text style={styles.qtyText}>−</Text></Pressable>
                <Text style={styles.qtyText}>{quantity}</Text>
                <Pressable accessibilityRole="button" style={styles.qtyBtn} onPress={() => setQuantity((q) => Math.min(20, q + 1))}><Text style={styles.qtyText}>＋</Text></Pressable>
              </View>
            </View>
            <Text style={styles.note}>
              About {formatMoney(item.price + extra, item.currency)} each. PULA confirms the final price at checkout.
            </Text>
            {problem ? <Text style={styles.muted}>{problem}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button label="Add to cart" onPress={submit} loading={busy} disabled={!!problem || !item.available} fullWidth />
            <Button label="Cancel" onPress={onClose} variant="ghost" fullWidth />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing[5], maxHeight: '88%' },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  muted: { fontSize: fontSize.xs, color: colors.muted, fontWeight: '400' },
  groupTitle: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  option: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing[3], borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  optionOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  optionText: { fontSize: fontSize.sm, color: colors.ink },
  qtyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qty: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  qtyBtn: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.cardSunken, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: fontSize.md, fontWeight: '600', color: colors.ink },
  note: { fontSize: fontSize.sm, color: colors.ink, backgroundColor: colors.infoSoft, padding: spacing[3], borderRadius: radius.md },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
});
