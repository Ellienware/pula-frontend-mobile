import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { MoneyDisplay } from './MoneyDisplay';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { proposalAmount, proposalLines, proposalTitle } from '../lib/proposalFormatting';
import type { ProposedAction } from '../types/api';

interface ProposalCardProps {
  action: ProposedAction;
  fallbackCurrency: string;
  status: 'pending' | 'confirming' | 'done' | 'cancelled';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * The one place PULA AI shows a proposed financial or data-changing action.
 * Confirm here calls the real backend execute() with the proposal id the
 * backend already generated — this component never lets the person edit an
 * amount or destination; it only displays what the backend proposed and
 * asks for a yes/no on exactly that.
 */
export function ProposalCard({ action, fallbackCurrency, status, onConfirm, onCancel }: ProposalCardProps) {
  const amount = proposalAmount(action, fallbackCurrency);
  const lines = proposalLines(action);

  if (status === 'cancelled') {
    return (
      <View style={styles.card}>
        <Text style={styles.cancelledText}>Cancelled — nothing was done.</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{proposalTitle(action)}</Text>

      {lines.length > 0 ? (
        <View style={styles.linesBlock}>
          {lines.map((line) => (
            <View key={line.label} style={styles.lineRow}>
              <Text style={styles.lineLabel}>{line.label}</Text>
              <Text style={styles.lineValue}>{line.value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {amount ? (
        <View style={styles.amountBlock}>
          <MoneyDisplay amount={amount.amount} currency={amount.currency} size="lg" />
        </View>
      ) : null}

      {status !== 'done' ? (
        <View style={styles.actions}>
          <Button label="Cancel" onPress={onCancel} variant="ghost" size="md" style={{ flex: 1 }} disabled={status === 'confirming'} />
          <Button label="Confirm" onPress={onConfirm} size="md" style={{ flex: 1 }} loading={status === 'confirming'} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing[2],
    backgroundColor: colors.paper,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    padding: spacing[3],
  },
  title: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[2],
  },
  linesBlock: {
    gap: spacing[1],
    marginBottom: spacing[2],
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  lineLabel: {
    fontSize: fontSize.xs,
    color: colors.muted,
  },
  lineValue: {
    fontSize: fontSize.xs,
    color: colors.ink,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: spacing[3],
  },
  amountBlock: {
    marginBottom: spacing[3],
  },
  actions: {
    flexDirection: 'row',
    gap: spacing[2],
  },
  cancelledText: {
    fontSize: fontSize.xs,
    color: colors.muted,
    fontStyle: 'italic',
  },
});
