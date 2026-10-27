import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Button } from '../../components/Button';
import { ErrorState, LoadingState } from '../../components/States';
import { TrendPanel } from '../../components/TrendPanel';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { ApiError, NetworkError } from '../../lib/apiClient';
import { cashFlowApi } from '../../services/cashFlowApi';

const EXPENSE_CATEGORIES = ['STOCK', 'DELIVERY', 'OPERATING', 'OTHER'] as const;
type ExpenseCategory = typeof EXPENSE_CATEGORIES[number];

/** Returns YYYY-MM-DD for the first day of the month N months ago. */
function monthFrom(offset: number) {
  const d = new Date();
  d.setMonth(d.getMonth() - offset);
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}
function monthTo(from: string) {
  const d = new Date(from);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}
function monthLabel(from: string) {
  const d = new Date(from + 'T00:00:00Z');
  return d.toLocaleString('default', { month: 'long', year: 'numeric' });
}

const MONTHS = Array.from({ length: 6 }, (_, i) => {
  const from = monthFrom(i);
  return { from, to: monthTo(from), label: monthLabel(from) };
});

/**
 * PULA Cash Flow mobile screen (brief §16-17).
 * Shows a simple income/expense summary built from real PULA transaction
 * data + optional manual entries. NOT an accounting system.
 */
export default function CashFlowScreen() {
  const queryClient = useQueryClient();
  const [monthIdx, setMonthIdx] = useState(0);
  const [showAddIncome, setShowAddIncome] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeDate, setIncomeDate] = useState(new Date().toISOString().slice(0, 10));
  const [incomeDesc, setIncomeDesc] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseCat, setExpenseCat] = useState<ExpenseCategory>('OPERATING');
  const [formError, setFormError] = useState<string | null>(null);

  const { from, to, label } = MONTHS[monthIdx];

  const summaryQuery = useQuery({
    queryKey: ['cashflow-summary', from, to],
    queryFn: () => cashFlowApi.summary(from, to),
  });

  const addIncome = useMutation({
    mutationFn: () => cashFlowApi.recordIncome({
      amount: Number(incomeAmount), currency: 'ZAR',
      receivedDate: incomeDate, description: incomeDesc || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashflow-summary'] });
      setIncomeAmount(''); setIncomeDesc(''); setShowAddIncome(false); setFormError(null);
    },
    onError: (e) => setFormError(e instanceof ApiError || e instanceof NetworkError ? e.message : 'Could not save income.'),
  });

  const addExpense = useMutation({
    mutationFn: () => cashFlowApi.recordExpense({
      amount: Number(expenseAmount), currency: 'ZAR',
      incurredDate: expenseDate, description: expenseDesc || undefined, category: expenseCat,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cashflow-summary'] });
      setExpenseAmount(''); setExpenseDesc(''); setShowAddExpense(false); setFormError(null);
    },
    onError: (e) => setFormError(e instanceof ApiError || e instanceof NetworkError ? e.message : 'Could not save expense.'),
  });

  const deleteEntry = useMutation({
    mutationFn: ({ id, type }: { id: string; type: 'income' | 'expense' }) =>
      type === 'income' ? cashFlowApi.deleteIncome(id) : cashFlowApi.deleteExpense(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cashflow-summary'] }),
  });

  const s = summaryQuery.data;
  const net = s?.netCashMovement ?? 0;
  const netPositive = net >= 0;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'PULA Cash Flow', headerStyle: { backgroundColor: colors.paper } }} />
      <Pressable onPress={() => router.push('/money/funding')} accessibilityRole="button"
        style={{ alignSelf: 'flex-start', paddingVertical: spacing[2] }}>
        <Text style={{ color: colors.goldStrong, fontWeight: '700', fontSize: fontSize.sm }}>Funding readiness →</Text>
      </Pressable>

      <TrendPanel />

      {/* Month picker */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing[2], paddingBottom: spacing[2] }}>
        {MONTHS.map((m, i) => (
          <Pressable accessibilityRole="button" key={m.from} onPress={() => setMonthIdx(i)}
            style={[styles.pill, monthIdx === i && styles.pillActive]}>
            <Text style={[styles.pillText, monthIdx === i && styles.pillTextActive]}>{m.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {summaryQuery.isLoading && <LoadingState label="Loading cash flow…" />}
      {summaryQuery.isError && <ErrorState message="Could not load cash flow." onRetry={summaryQuery.refetch} error={summaryQuery.error} />}

      {s && (
        <>
          {/* Summary card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{label}</Text>
            {!s.profileComplete && (
              <View style={styles.warnBadge}>
                <Text style={styles.warnBadgeText}>Business profile incomplete</Text>
              </View>
            )}

            {/* Income rows */}
            <View style={styles.tableRow}>
              <Text style={[styles.tableLabel, styles.incomeColor]}>
                Sales ({s.saleCount} order{s.saleCount !== 1 ? 's' : ''})
              </Text>
              <Text style={[styles.tableAmount, styles.incomeColor]}>R{s.salesIncome.toFixed(2)}</Text>
            </View>
            {(s.foodSales ?? 0) > 0 && (
              <View style={styles.tableRow}>
                <Text style={[styles.tableLabel, { paddingLeft: 16, opacity: 0.75 }]}>of which food sales</Text>
                <Text style={[styles.tableAmount, { opacity: 0.75 }]}>R{(s.foodSales ?? 0).toFixed(2)}</Text>
              </View>
            )}
            {(s.ownDeliveryIncome ?? 0) > 0 && (
              <View style={styles.tableRow}>
                <Text style={[styles.tableLabel, { paddingLeft: 16, opacity: 0.75 }]}>of which delivery fees you kept (own riders)</Text>
                <Text style={[styles.tableAmount, { opacity: 0.75 }]}>R{(s.ownDeliveryIncome ?? 0).toFixed(2)}</Text>
              </View>
            )}
            {s.otherIncome > 0 && (
              <View style={styles.tableRow}>
                <Text style={[styles.tableLabel, styles.incomeColor]}>Other income</Text>
                <Text style={[styles.tableAmount, styles.incomeColor]}>R{s.otherIncome.toFixed(2)}</Text>
              </View>
            )}
            <View style={[styles.tableRow, styles.subtotalRow]}>
              <Text style={styles.subtotalLabel}>Total income</Text>
              <Text style={styles.subtotalAmount}>R{s.totalIncome.toFixed(2)}</Text>
            </View>

            {((s.foodCommission ?? 0) > 0 || (s.merchantProtectionIncome ?? 0) > 0 ||
              (s.foodSettlementsPaid ?? 0) > 0 || (s.foodSettlementsOwed ?? 0) > 0) && (
              <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#EAF2FB' }}>
                <Text style={{ fontWeight: '700' }}>PULA Food settlements</Text>
                <Text>
                  PULA commission R{(s.foodCommission ?? 0).toFixed(2)} is included in your expenses.
                  {(s.merchantProtectionIncome ?? 0) > 0
                    ? ` Compensation of R${(s.merchantProtectionIncome ?? 0).toFixed(2)} for prepared food PULA could not deliver is included in your income.`
                    : ''}
                  {' '}Paid out so far: R{(s.foodSettlementsPaid ?? 0).toFixed(2)}; still to be paid: R{(s.foodSettlementsOwed ?? 0).toFixed(2)}.
                  Payouts and refunds are shown for information and are not counted twice.
                </Text>
              </View>
            )}

            {(s.pulaRideDeliveryFees ?? 0) > 0 && (
              <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#EAF2FB' }}>
                <Text style={{ fontWeight: '700' }}>PULA Ride deliveries (not part of your income)</Text>
                <Text>
                  Customers paid R{(s.pulaRideDeliveryFees ?? 0).toFixed(2)} in delivery fees on your completed orders. PULA Ride drivers earned
                  R{(s.pulaRideDriverEarnings ?? 0).toFixed(2)} (80%) and PULA kept R{(s.pulaRideFeeIncome ?? 0).toFixed(2)} (20%). These fees aren't food
                  sales, so they aren't counted in your sales above.
                </Text>
              </View>
            )}

            <View style={styles.divider} />

            {/* Expense rows */}
            {s.stockSpend > 0 && (
              <View style={styles.tableRow}>
                <Text style={[styles.tableLabel, styles.expenseColor]}>
                  Stock purchases ({s.stockOrderCount})
                </Text>
                <Text style={[styles.tableAmount, styles.expenseColor]}>−R{s.stockSpend.toFixed(2)}</Text>
              </View>
            )}
            {s.deliverySpend > 0 && (
              <View style={styles.tableRow}>
                <Text style={[styles.tableLabel, styles.expenseColor]}>Delivery</Text>
                <Text style={[styles.tableAmount, styles.expenseColor]}>−R{s.deliverySpend.toFixed(2)}</Text>
              </View>
            )}
            {s.operatingExpenses > 0 && (
              <View style={styles.tableRow}>
                <Text style={[styles.tableLabel, styles.expenseColor]}>Operating expenses</Text>
                <Text style={[styles.tableAmount, styles.expenseColor]}>−R{s.operatingExpenses.toFixed(2)}</Text>
              </View>
            )}
            <View style={[styles.tableRow, styles.subtotalRow]}>
              <Text style={styles.subtotalLabel}>Total expenses</Text>
              <Text style={styles.subtotalAmount}>−R{s.totalExpenses.toFixed(2)}</Text>
            </View>

            {/* Net */}
            <View style={[styles.tableRow, styles.netRow]}>
              <Text style={styles.netLabel}>Net cash movement</Text>
              <Text style={[styles.netAmount, { color: netPositive ? colors.success : colors.danger }]}>
                {netPositive ? '+' : '−'}R{Math.abs(net).toFixed(2)}
              </Text>
            </View>

            {s.totalIncome === 0 && s.totalExpenses === 0 && (
              <Text style={styles.emptyNote}>
                No recorded activity for this period. Complete sales on PULA Market or add manual records to see them here.
              </Text>
            )}
          </View>

          {/* Quick-add buttons */}
          <View style={styles.actionRow}>
            <Pressable accessibilityRole="button" style={styles.actionBtn} onPress={() => { setShowAddIncome((v) => !v); setShowAddExpense(false); }}>
              <Text style={styles.actionBtnText}>+ Record income</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.actionBtn} onPress={() => { setShowAddExpense((v) => !v); setShowAddIncome(false); }}>
              <Text style={styles.actionBtnText}>+ Record expense</Text>
            </Pressable>
          </View>

          {/* Add income form */}
          {showAddIncome && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Record income</Text>
              <Text style={styles.helpText}>
                For income that didn't come through PULA Market (e.g. a cash sale, catering job).
              </Text>
              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Amount (R)</Text>
                  <TextInput accessibilityLabel="Amount in rand" style={styles.input} value={incomeAmount} onChangeText={setIncomeAmount}
                    keyboardType="numeric" placeholder="0.00" placeholderTextColor={colors.muted2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput accessibilityLabel="Date, year-month-day" style={styles.input} value={incomeDate} onChangeText={setIncomeDate}
                    placeholder="2026-09-01" placeholderTextColor={colors.muted2} />
                </View>
              </View>
              <Text style={styles.fieldLabel}>Description (optional)</Text>
              <TextInput accessibilityLabel="Description (optional)" style={styles.input} value={incomeDesc} onChangeText={setIncomeDesc}
                placeholder="e.g. Cash sale, catering job" placeholderTextColor={colors.muted2} />
              {formError && <Text style={styles.errorText}>{formError}</Text>}
              <Button label={addIncome.isPending ? 'Saving…' : 'Save income'}
                onPress={() => addIncome.mutate()} disabled={addIncome.isPending || !incomeAmount}
                fullWidth loading={addIncome.isPending} />
            </View>
          )}

          {/* Add expense form */}
          {showAddExpense && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Record expense</Text>
              <Text style={styles.helpText}>
                For costs not captured by PULA (packaging, electricity, transport). Stock orders on PULA are auto-recorded.
              </Text>
              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Amount (R)</Text>
                  <TextInput accessibilityLabel="Amount in rand" style={styles.input} value={expenseAmount} onChangeText={setExpenseAmount}
                    keyboardType="numeric" placeholder="0.00" placeholderTextColor={colors.muted2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Date (YYYY-MM-DD)</Text>
                  <TextInput accessibilityLabel="Date, year-month-day" style={styles.input} value={expenseDate} onChangeText={setExpenseDate}
                    placeholder="2026-09-01" placeholderTextColor={colors.muted2} />
                </View>
              </View>
              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.catRow}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <Pressable accessibilityRole="button" key={c} onPress={() => setExpenseCat(c)}
                    style={[styles.catChip, expenseCat === c && styles.catChipActive]}>
                    <Text style={[styles.catChipText, expenseCat === c && styles.catChipTextActive]}>{c}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Description (optional)</Text>
              <TextInput accessibilityLabel="Description (optional)" style={styles.input} value={expenseDesc} onChangeText={setExpenseDesc}
                placeholder="e.g. Packaging materials" placeholderTextColor={colors.muted2} />
              {formError && <Text style={styles.errorText}>{formError}</Text>}
              <Button label={addExpense.isPending ? 'Saving…' : 'Save expense'}
                onPress={() => addExpense.mutate()} disabled={addExpense.isPending || !expenseAmount}
                fullWidth loading={addExpense.isPending} />
            </View>
          )}

          {/* Recent ledger */}
          {(s.recentIncome.length > 0 || s.recentExpenses.length > 0) && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Recent activity</Text>
              {[
                ...s.recentIncome.map((e) => ({ ...e, _type: 'income' as const, date: e.receivedDate })),
                ...s.recentExpenses.map((e) => ({ ...e, _type: 'expense' as const, date: e.incurredDate })),
              ]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 10)
                .map((row) => (
                  <View key={row.id} style={styles.ledgerRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.ledgerDate}>{row.date}</Text>
                      <Text style={styles.ledgerDesc} numberOfLines={1}>
                        {row.description ?? (row._type === 'income' ? 'Sale' : row.category)}
                        {row.source === 'MANUAL' && ' (manual)'}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.ledgerAmount, { color: row._type === 'income' ? colors.success : colors.danger }]}>
                        {row._type === 'income' ? '+' : '−'}R{row.amount.toFixed(2)}
                      </Text>
                      {row.source === 'MANUAL' && (
                        <Pressable accessibilityRole="button" onPress={() => deleteEntry.mutate({ id: row.id, type: row._type })}>
                          <Text style={styles.deleteText}>Remove</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { padding: spacing[5], gap: spacing[4], paddingBottom: spacing[16] },
  pill: { paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radius.full, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  pillActive: { backgroundColor: colors.gold, borderColor: colors.goldStrong },
  pillText: { fontSize: fontSize.xs, color: colors.ink },
  pillTextActive: { color: colors.white, fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing[5], gap: spacing[3], shadowColor: colors.ink, shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  cardTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  warnBadge: { backgroundColor: colors.warningSoft, borderRadius: radius.sm, paddingHorizontal: spacing[3], paddingVertical: spacing[1], alignSelf: 'flex-start' },
  warnBadgeText: { fontSize: fontSize.xs, color: colors.warning, fontWeight: '700' },
  tableRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing[1] },
  tableLabel: { fontSize: fontSize.base, color: colors.ink },
  tableAmount: { fontSize: fontSize.base, fontWeight: '600', fontVariant: ['tabular-nums'] },
  incomeColor: { color: colors.successStrong },
  expenseColor: { color: colors.dangerStrong },
  subtotalRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing[2], marginTop: spacing[1] },
  subtotalLabel: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  subtotalAmount: { fontSize: fontSize.base, fontWeight: '700', color: colors.ink },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: spacing[2] },
  netRow: { borderTopWidth: 2, borderTopColor: colors.lineStrong, paddingTop: spacing[3], marginTop: spacing[1] },
  netLabel: { fontSize: fontSize.md, fontWeight: '800', color: colors.ink },
  netAmount: { fontSize: fontSize.md, fontWeight: '800', fontVariant: ['tabular-nums'] },
  emptyNote: { fontSize: fontSize.sm, color: colors.muted, marginTop: spacing[2] },
  actionRow: { flexDirection: 'row', gap: spacing[3] },
  actionBtn: { flex: 1, backgroundColor: colors.tealSoft, borderRadius: radius.md, paddingVertical: spacing[3], alignItems: 'center' },
  actionBtnText: { color: colors.tealStrong, fontWeight: '700', fontSize: fontSize.sm },
  fieldRow: { flexDirection: 'row', gap: spacing[3] },
  fieldLabel: { fontSize: fontSize.sm, fontWeight: '600', color: colors.ink, marginBottom: spacing[1] },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: spacing[4], paddingVertical: 11, fontSize: fontSize.base, color: colors.ink, backgroundColor: colors.paper, marginBottom: spacing[3] },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[3] },
  catChip: { paddingHorizontal: spacing[3], paddingVertical: spacing[2], borderRadius: radius.full, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  catChipActive: { backgroundColor: colors.gold, borderColor: colors.goldStrong },
  catChipText: { fontSize: fontSize.xs, color: colors.ink },
  catChipTextActive: { color: colors.white, fontWeight: '700' },
  helpText: { fontSize: fontSize.sm, color: colors.muted },
  errorText: { color: colors.dangerStrong, fontSize: fontSize.sm },
  ledgerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: spacing[2], borderBottomWidth: 1, borderBottomColor: colors.line, gap: spacing[3] },
  ledgerDate: { fontSize: fontSize.xs, color: colors.muted2 },
  ledgerDesc: { fontSize: fontSize.sm, color: colors.ink },
  ledgerAmount: { fontSize: fontSize.sm, fontWeight: '700' },
  deleteText: { fontSize: fontSize.xs, color: colors.dangerStrong, marginTop: 2 },
});
