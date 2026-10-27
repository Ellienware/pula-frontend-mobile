import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../../components/Card';
import { MoneyDisplay } from '../../../components/MoneyDisplay';
import { colors, fontSize, radius, spacing } from '../../../constants/theme';
import { moneyApi } from '../../../services/moneyApi';
import { Icon } from '../../../components/Icon';

export default function MoneyScreen() {
  const budgetQuery = useQuery({ queryKey: ['money-budget'], queryFn: moneyApi.getBudget, retry: false });
  const summaryQuery = useQuery({ queryKey: ['money-income-summary'], queryFn: moneyApi.incomeSummary });

  const budget = budgetQuery.data;
  const summary = summaryQuery.data;
  const hasIncomeHistory = (summary?.buckets ?? []).some((b) => b.recordCount > 0);

  return (
    <ScrollView style={styles.flex} contentContainerStyle={[styles.container, { paddingTop: spacing[4] }]}>
      <Text style={styles.subtitle}>Plan your income, track a budget, and check big decisions — not financial advice, just a clearer picture of your own numbers.</Text>

      {(budget || hasIncomeHistory) && (
        <Card style={styles.snapshotCard}>
          {budget && (
            <View style={styles.snapshotRow}>
              <Text style={styles.snapshotLabel}>{budget.label}</Text>
              <MoneyDisplay amount={budget.totalAllocated} currency={budget.currency} style={styles.snapshotAmount} />
            </View>
          )}
          {hasIncomeHistory && summary?.averagePerBucket != null && (
            <View style={styles.snapshotRow}>
              <Text style={styles.snapshotLabel}>Avg. weekly income</Text>
              <MoneyDisplay amount={summary.averagePerBucket} currency={summary.currency} style={styles.snapshotAmount} />
            </View>
          )}
        </Card>
      )}

      <View style={styles.actionsGrid}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/money/budget')} style={[styles.actionCard, styles.actionCardPrimary]}>
          <Icon name="chart" size={26} color={colors.ink} />
          <Text style={styles.actionTitlePrimary}>Income &amp; Budget</Text>
          <Text style={styles.actionSubtitlePrimary}>Log income and set up a simple budget</Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.push('/money/afford')} style={styles.actionCard}>
          <Icon name="help" size={26} color={colors.ink} />
          <Text style={styles.actionTitle}>Can I Afford This?</Text>
          <Text style={styles.actionSubtitle}>Check an amount against your budget or income</Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.push('/money/credit')} style={styles.actionCard}>
          <Icon name="file" size={26} color={colors.ink} />
          <Text style={styles.actionTitle}>Loan Cost Calculator</Text>
          <Text style={styles.actionSubtitle}>See what a loan would really cost — educational only</Text>
        </Pressable>

        <Pressable onPress={() => router.push('/wallet')} style={styles.actionCard} accessibilityRole="button" accessibilityLabel="Demo wallet. Simulated funds, not real money.">
          <Icon name="wallet" size={26} color={colors.ink} />
          <Text style={styles.actionTitle}>Demo Wallet</Text>
          <Text style={styles.actionSubtitle}>Send, request and pay with simulated funds. Not real money.</Text>
        </Pressable>

        <Pressable onPress={() => router.push('/future')} style={styles.actionCard} accessibilityRole="button" accessibilityLabel="PULA Future. Planning and simulation only, no money moves.">
          <Icon name="sprout" size={26} color={colors.ink} />
          <Text style={styles.actionTitle}>PULA Future</Text>
          <Text style={styles.actionSubtitle}>Plan goals, try allocation scenarios and learn. Planning only — no money moves.</Text>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.push('/money/scam')} style={styles.actionCard}>
          <Icon name="shield" size={26} color={colors.ink} />
          <Text style={styles.actionTitle}>ScamShield</Text>
          <Text style={styles.actionSubtitle}>Check a suspicious message for warning signs</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  container: { paddingHorizontal: spacing[5], paddingBottom: spacing[16] },
  title: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    color: colors.ink,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginTop: 2,
    marginBottom: spacing[5],
  },
  snapshotCard: {
    marginBottom: spacing[5],
    gap: spacing[2],
  },
  snapshotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  snapshotLabel: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  snapshotAmount: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
  },
  actionsGrid: {
    gap: spacing[3],
    marginBottom: spacing[6],
  },
  actionCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing[5],
  },
  actionCardPrimary: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  actionGlyph: {
    fontSize: 28,
    marginBottom: spacing[2],
  },
  actionTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.ink,
  },
  actionSubtitle: {
    fontSize: fontSize.xs,
    color: colors.muted,
    marginTop: 2,
  },
  actionTitlePrimary: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.white,
  },
  actionSubtitlePrimary: {
    fontSize: fontSize.xs,
    color: colors.tealSoft,
    marginTop: 2,
  },
});
