import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from './Button';
import { formatMoney } from './MoneyDisplay';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { ApiError, NetworkError } from '../lib/apiClient';
import {
  SIMULATED_NOTE, checkCustomAllocation, checkItems, checkPercentAllocation, describeSplitError, splitTypeLabel, toBasisPoints, toMinor,
} from '../lib/splitBillLogic';
import { circleApi } from '../services/circleApi';
import { splitBillApi } from '../services/splitBillApi';
import type { SplitType } from '../types/enums';
import type { CreateExpenseRequest, ExpensePreview, ExpenseResponse } from '../types/splitBill';

const TYPES: SplitType[] = ['EQUAL', 'CUSTOM', 'PERCENTAGE', 'ITEM_BASED'];

interface Row { userId: string; included: boolean; value: string }
interface ItemRow { name: string; amount: string; assignees: string[] }

function friendly(err: unknown): string {
  if (err instanceof ApiError) return describeSplitError({ status: err.status, message: err.message, code: (err.body as { code?: string } | null)?.code });
  if (err instanceof NetworkError) return err.message;
  return 'Something went wrong. Nothing was taken.';
}

/**
 * Create or edit a split bill: fill in, REVIEW the shares the server calculated, then save. The app never splits or rounds
 * money; it only checks that what was typed adds up. Saving takes no money: each person is asked and must confirm themselves.
 */
export function SplitBillSheet({
  visible, circleId, onClose, existing, currencyCode = 'ZAR',
}: { visible: boolean; circleId: string; onClose: () => void; existing?: ExpenseResponse; currencyCode?: string }) {
  const queryClient = useQueryClient();
  const membersQuery = useQuery({ queryKey: ['circle-members', circleId], queryFn: () => circleApi.members(circleId), enabled: visible });
  const members = membersQuery.data ?? [];
  const [description, setDescription] = useState(existing?.description ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [total, setTotal] = useState(existing ? existing.amount.toFixed(2) : '');
  const [dueDate, setDueDate] = useState(existing?.dueDate ?? '');
  const [splitType, setSplitType] = useState<SplitType>(existing?.splitType ?? 'EQUAL');
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [values, setValues] = useState<Record<string, string>>({});
  const [items, setItems] = useState<ItemRow[]>([{ name: '', amount: '', assignees: [] }]);
  const [preview, setPreview] = useState<ExpensePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef(`k-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  const rows: Row[] = members.map((m) => ({ userId: m.userId, included: !excluded.has(m.userId), value: values[m.userId] ?? '' }));
  const included = rows.filter((r) => r.included);
  const totalMinor = toMinor(total);
  const nameOf = (id: string) => members.find((m) => m.userId === id)?.fullName ?? '';
  const invalidate = () => { setPreview(null); setError(null); };

  function problem(): string | null {
    if (!description.trim()) return 'Give the expense a title';
    if (totalMinor === null || totalMinor <= 0) return 'Enter a total with at most two decimals';
    if (included.length === 0) return 'Select at least one participant';
    if (splitType === 'CUSTOM') { const c = checkCustomAllocation(totalMinor, included.map((r) => toMinor(r.value))); if (!c.ok) return c.message; }
    if (splitType === 'PERCENTAGE') { const c = checkPercentAllocation(included.map((r) => toBasisPoints(r.value))); if (!c.ok) return c.message; }
    if (splitType === 'ITEM_BASED') {
      const c = checkItems(totalMinor, items.map((i) => ({ amountMinor: toMinor(i.amount), assignees: i.assignees.filter((a) => included.some((r) => r.userId === a)) })));
      if (!c.ok) return c.message;
      if (items.some((i) => !i.name.trim())) return 'Every item needs a name';
    }
    return null;
  }

  function body(): CreateExpenseRequest {
    const clean = (s: string) => s.trim().replace(',', '.');
    return {
      description: description.trim(), note: note.trim() || undefined, amount: clean(total), splitType,
      dueDate: dueDate.trim() || undefined,
      participants: included.map((r) => ({
        userId: r.userId,
        amount: splitType === 'CUSTOM' ? clean(r.value) : undefined,
        percentage: splitType === 'PERCENTAGE' ? clean(r.value) : undefined,
      })),
      items: splitType === 'ITEM_BASED'
        ? items.map((i) => ({ name: i.name.trim(), amount: clean(i.amount), assigneeUserIds: i.assignees.filter((a) => included.some((r) => r.userId === a)) }))
        : undefined,
    };
  }

  async function review() {
    const p = problem();
    if (p) { setError(p); return; }
    setBusy(true); setError(null);
    try { setPreview(await splitBillApi.preview(circleId, body())); } catch (e) { setError(friendly(e)); } finally { setBusy(false); }
  }

  async function save() {
    setBusy(true); setError(null);
    try {
      if (existing) await splitBillApi.update(circleId, existing.id, existing.revision, body());
      else await splitBillApi.create(circleId, body(), key.current);
      queryClient.invalidateQueries({ queryKey: ['circle-expenses', circleId] });
      queryClient.invalidateQueries({ queryKey: ['split-bills'] });
      onClose();
    } catch (e) { setError(friendly(e)); } finally { setBusy(false); }
  }

  const patchItem = (i: number, patch: Partial<ItemRow>) => { setItems((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x))); invalidate(); };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{existing ? 'Edit expense' : 'Split a bill'}</Text>
            <Text style={styles.notice}>Saving takes no money. Each person is asked first and must confirm for themselves. {SIMULATED_NOTE}</Text>

            <Text style={styles.label}>Title</Text>
            <TextInput accessibilityLabel="Bill title" style={styles.input} value={description} maxLength={120} onChangeText={(t) => { setDescription(t); invalidate(); }} placeholder="e.g. Dinner" placeholderTextColor={colors.muted2} />
            <Text style={styles.label}>Note (optional)</Text>
            <TextInput accessibilityLabel="Note (optional)" style={styles.input} value={note} maxLength={1000} onChangeText={(t) => { setNote(t); invalidate(); }} placeholderTextColor={colors.muted2} />
            <Text style={styles.label}>Total ({currencyCode})</Text>
            <TextInput accessibilityLabel="Total amount" style={styles.input} value={total} onChangeText={(t) => { setTotal(t); invalidate(); }} placeholder="0.00" placeholderTextColor={colors.muted2} keyboardType="decimal-pad" />
            <Text style={styles.label}>Due date (optional, YYYY-MM-DD)</Text>
            <TextInput accessibilityLabel="Due date, year-month-day (optional)" style={styles.input} value={dueDate} onChangeText={(t) => { setDueDate(t); invalidate(); }} placeholder="2026-11-30" placeholderTextColor={colors.muted2} autoCapitalize="none" />

            <Text style={styles.label}>Split</Text>
            <View style={styles.chipRow}>
              {TYPES.map((t) => (
                <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: splitType === t }} onPress={() => { setSplitType(t); invalidate(); }}
                  style={[styles.chip, splitType === t && styles.chipSelected]}>
                  <Text style={[styles.chipText, splitType === t && styles.chipTextSelected]}>{splitTypeLabel(t)}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Who is in it</Text>
            {members.map((m) => {
              const on = !excluded.has(m.userId);
              return (
                <View key={m.userId} style={styles.memberRow}>
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={styles.memberToggle}
                    onPress={() => { setExcluded((p) => { const n = new Set(p); if (n.has(m.userId)) n.delete(m.userId); else n.add(m.userId); return n; }); invalidate(); }}>
                    <View style={[styles.checkbox, on && styles.checkboxOn]} />
                    <Text style={styles.memberName}>{m.fullName}</Text>
                  </Pressable>
                  {on && (splitType === 'CUSTOM' || splitType === 'PERCENTAGE') && (
                    <TextInput style={[styles.input, styles.valueInput]} value={values[m.userId] ?? ''} keyboardType="decimal-pad"
                      placeholder={splitType === 'PERCENTAGE' ? '0.00 %' : '0.00'} placeholderTextColor={colors.muted2}
                      accessibilityLabel={`${splitType === 'PERCENTAGE' ? 'Percentage' : 'Amount'} for ${m.fullName}`}
                      onChangeText={(t) => { setValues((p) => ({ ...p, [m.userId]: t })); invalidate(); }} />
                  )}
                </View>
              );
            })}

            {splitType === 'ITEM_BASED' && (
              <View style={{ gap: spacing[3], marginTop: spacing[3] }}>
                {items.map((it, i) => (
                  <View key={i} style={styles.itemBox}>
                    <TextInput accessibilityLabel={`Name of item ${i + 1}`} style={styles.input} value={it.name} placeholder="Item" placeholderTextColor={colors.muted2} onChangeText={(t) => patchItem(i, { name: t })} />
                    <TextInput accessibilityLabel={`Amount for item ${i + 1}`} style={[styles.input, { marginTop: spacing[2] }]} value={it.amount} placeholder="0.00" keyboardType="decimal-pad" placeholderTextColor={colors.muted2} onChangeText={(t) => patchItem(i, { amount: t })} />
                    <View style={[styles.chipRow, { marginTop: spacing[2] }]}>
                      {included.map((r) => {
                        const on = it.assignees.includes(r.userId);
                        return (
                          <Pressable accessibilityRole="button" key={r.userId} onPress={() => patchItem(i, { assignees: on ? it.assignees.filter((a) => a !== r.userId) : [...it.assignees, r.userId] })}
                            style={[styles.chip, on && styles.chipSelected]}>
                            <Text style={[styles.chipText, on && styles.chipTextSelected]}>{nameOf(r.userId)}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {items.length > 1 && <Button label="Remove item" variant="ghost" onPress={() => { setItems((p) => p.filter((_, k) => k !== i)); invalidate(); }} />}
                  </View>
                ))}
                <Button label="Add item" variant="secondary" onPress={() => { setItems((p) => [...p, { name: '', amount: '', assignees: [] }]); invalidate(); }} />
              </View>
            )}

            {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}

            {preview && (
              <View style={styles.previewBox}>
                <Text style={styles.label}>Review the shares</Text>
                {preview.shares.map((s) => (
                  <View key={s.userId} style={styles.previewRow}>
                    <Text style={styles.memberName}>{s.userName}{s.percentage != null ? ` · ${s.percentage.toFixed(2)}%` : ''}</Text>
                    <Text style={styles.memberName}>{formatMoney(s.amount, preview.currency)}</Text>
                  </View>
                ))}
                <Text style={styles.hint}>{preview.roundingRule}</Text>
                <Text style={styles.hint}>The shares add up to exactly {formatMoney(preview.amount, preview.currency)}.</Text>
              </View>
            )}

            <View style={styles.actions}>
              <Button label="Cancel" onPress={onClose} variant="ghost" style={{ flex: 1 }} disabled={busy} />
              {!preview
                ? <Button label="Review shares" onPress={review} loading={busy} style={{ flex: 1 }} />
                : <Button label={existing ? 'Save changes' : 'Create and ask everyone'} onPress={save} loading={busy} style={{ flex: 1 }} />}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(27, 23, 18, 0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing[6], maxHeight: '90%' },
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink, marginBottom: spacing[2] },
  notice: { fontSize: fontSize.sm, color: colors.warning, backgroundColor: colors.warningSoft, padding: spacing[3], borderRadius: radius.md },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink, marginTop: spacing[3], marginBottom: spacing[1] },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: spacing[4], paddingVertical: 12, fontSize: fontSize.base, backgroundColor: colors.paper, color: colors.ink },
  valueInput: { width: 110, paddingVertical: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.full, paddingHorizontal: spacing[3], paddingVertical: spacing[2] },
  chipSelected: { backgroundColor: colors.goldSoft, borderColor: colors.gold },
  chipText: { fontSize: fontSize.sm, color: colors.ink },
  chipTextSelected: { fontWeight: '700' },
  memberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing[1] },
  memberToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flex: 1 },
  memberName: { fontSize: fontSize.base, color: colors.ink },
  checkbox: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: colors.lineStrong },
  checkboxOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  itemBox: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3] },
  previewBox: { marginTop: spacing[4], borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[3] },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  hint: { fontSize: fontSize.sm, color: colors.muted, marginTop: spacing[1] },
  error: { color: colors.dangerStrong, marginTop: spacing[3], fontSize: fontSize.sm },
  actions: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[5] },
});
