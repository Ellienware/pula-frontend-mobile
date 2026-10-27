import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';

export type DemoNoticeKind = 'checkout' | 'taxi' | 'payout' | 'refund' | 'contribution';

// Each line says what is NOT happening, so a "paid" or "completed" status can never be
// read as real settlement.
const COPY: Record<DemoNoticeKind, string> = {
  checkout: 'No real money moves. Orders here are simulated; no shop, restaurant or supplier is actually paid.',
  taxi: 'This is a simulated fare. Nothing is paid to the driver or the taxi association.',
  payout: 'These payouts are simulated records. Nothing has been paid into a real bank or mobile-money account.',
  refund: 'Refunds here are simulated. Nothing is sent back to a real account.',
  contribution: 'No real money moves. This only updates a simulated balance inside the app.',
};

/** Shown wherever money appears to be paid, refunded or paid out outside the wallet screens. */
export function DemoPaymentNotice({ kind, style }: { kind: DemoNoticeKind; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[styles.box, style]}
      accessible
      accessibilityRole="alert"
      accessibilityLabel={`Demo payments only. ${COPY[kind]}`}
    >
      <Text style={styles.text}>
        <Text style={styles.strong}>Demo payments only. </Text>
        {COPY[kind]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.warningSoft, borderRadius: radius.md, padding: spacing[3], marginBottom: spacing[4], borderWidth: 1, borderColor: colors.warning },
  text: { color: colors.ink, fontSize: fontSize.sm },
  strong: { fontWeight: '700' },
});
