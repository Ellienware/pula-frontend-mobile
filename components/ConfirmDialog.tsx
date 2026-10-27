import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { Button } from './Button';
import { MoneyDisplay } from './MoneyDisplay';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Generic confirm/cancel modal for any non-trivial action (not payment-specific). */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.actions}>
            <Button label={cancelLabel} onPress={onCancel} variant="ghost" style={{ flex: 1 }} disabled={loading} />
            <Button
              label={confirmLabel}
              onPress={onConfirm}
              variant={destructive ? 'danger' : 'primary'}
              style={{ flex: 1 }}
              loading={loading}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

interface PaymentConfirmationProps {
  visible: boolean;
  /** e.g. "Pay Taxi", "Contribute", "Checkout" */
  actionTitle: string;
  /** Line items shown above the amount — e.g. Taxi code, Circle name, Order. */
  lines: { label: string; value: string }[];
  amount: number;
  currency: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * The one and only path by which a financial action in this app may proceed.
 * Every screen that calls a mutating money endpoint (contribute, pay taxi,
 * checkout, fulfil payment request) must route through this component and
 * only call the backend after onConfirm fires — never on its own, and never
 * from the AI assistant without this same confirmation appearing first.
 */
export function PaymentConfirmation({
  visible,
  actionTitle,
  lines,
  amount,
  currency,
  loading = false,
  onConfirm,
  onCancel,
}: PaymentConfirmationProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{actionTitle}</Text>

          <View style={styles.linesBlock}>
            {lines.map((line) => (
              <View key={line.label} style={styles.lineRow}>
                <Text style={styles.lineLabel}>{line.label}</Text>
                <Text style={styles.lineValue}>{line.value}</Text>
              </View>
            ))}
          </View>

          <View style={styles.amountBlock}>
            <Text style={styles.amountLabel}>Amount</Text>
            <MoneyDisplay amount={amount} currency={currency} size="xl" />
          </View>

          <View style={styles.actions}>
            <Button label="Cancel" onPress={onCancel} variant="ghost" style={{ flex: 1 }} disabled={loading} />
            <Button label="Confirm Payment" onPress={onConfirm} variant="primary" style={{ flex: 1 }} loading={loading} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(27, 23, 18, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: spacing[6],
    paddingBottom: spacing[8],
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing[4],
  },
  message: {
    fontSize: fontSize.base,
    color: colors.muted,
    marginBottom: spacing[4],
  },
  linesBlock: {
    borderRadius: radius.md,
    backgroundColor: colors.cardSunken,
    padding: spacing[4],
    gap: spacing[2],
  },
  lineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  lineLabel: {
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  lineValue: {
    fontSize: fontSize.sm,
    color: colors.ink,
    fontWeight: '600',
  },
  amountBlock: {
    alignItems: 'center',
    paddingVertical: spacing[6],
  },
  amountLabel: {
    fontSize: fontSize.sm,
    color: colors.muted,
    marginBottom: spacing[1],
  },
  actions: {
    flexDirection: 'row',
    gap: spacing[3],
  },
});
