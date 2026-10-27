import React from 'react';
import { StyleSheet, Text, TextStyle } from 'react-native';
import { colors, fontSize } from '../constants/theme';

/**
 * Formats a numeric amount with its currency code. Deliberately does NOT
 * accept a list of {amount, currency} pairs to sum — per the audit's currency
 * rule, values in different currencies must never be added together or
 * displayed as one combined figure. Each MoneyDisplay renders exactly one
 * currency's amount.
 */
export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    // Currency code not recognized by Intl (some MTN-market codes may not be) —
    // fall back to a plain "<code> <amount>" rendering rather than throwing.
    return `${currency} ${amount.toLocaleString('en', { maximumFractionDigits: 2 })}`;
  }
}

interface MoneyDisplayProps {
  amount: number;
  currency: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: string;
  style?: TextStyle;
}

export function MoneyDisplay({ amount, currency, size = 'md', color, style }: MoneyDisplayProps) {
  return (
    <Text style={[styles.base, sizeStyles[size], color ? { color } : null, style]}>
      {formatMoney(amount, currency)}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
});

const sizeStyles: Record<NonNullable<MoneyDisplayProps['size']>, TextStyle> = {
  sm: { fontSize: fontSize.sm },
  md: { fontSize: fontSize.md },
  lg: { fontSize: fontSize.xl },
  xl: { fontSize: fontSize['2xl'] },
};
