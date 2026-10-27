import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../constants/theme';
import { formatMoney } from '../MoneyDisplay';
import { Button } from '../Button';
import type { Tone } from '../../lib/walletLogic';
import { requestStatusLabel, requestStatusTone, txBadgeLabel, txStatusTone, txTitle } from '../../lib/walletLogic';
import type { PaymentRequest, WalletTransaction } from '../../types/wallet';

const TONES: Record<Tone, { fg: string; bg: string }> = {
  neutral: { fg: colors.ink, bg: colors.tealSoft },
  success: { fg: colors.successStrong, bg: colors.successSoft },
  pending: { fg: colors.warning, bg: colors.warningSoft },
  failed: { fg: colors.dangerStrong, bg: colors.dangerSoft },
  info: { fg: colors.info, bg: colors.infoSoft },
};

export function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  const t = TONES[tone];
  return <View style={[styles.pill, { backgroundColor: t.bg }]}><Text style={[styles.pillText, { color: t.fg }]}>{label}</Text></View>;
}

export function formatWhen(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

export function TransactionRow({ tx, onCancelWithdrawal }: { tx: WalletTransaction; onCancelWithdrawal?: (tx: WalletTransaction) => void }) {
  const sign = tx.direction === 'IN' ? '+' : '−';
  const money = formatMoney(Number(tx.amount), tx.currency);
  return (
    <View style={styles.row} accessible accessibilityLabel={`${txTitle(tx)}. ${tx.direction === 'IN' ? 'Plus' : 'Minus'} ${money}, simulated. Reference ${tx.reference}.`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{txTitle(tx)}</Text>
        <Text style={styles.rowSub}>{formatWhen(tx.createdAt)} · {tx.reference}{tx.failureReason ? ` · ${tx.failureReason}` : ''}</Text>
        {onCancelWithdrawal && tx.type === 'SIMULATED_WITHDRAWAL' && tx.status === 'PENDING' ? (
          <Button label="Cancel withdrawal" variant="ghost" onPress={() => onCancelWithdrawal(tx)} style={{ alignSelf: 'flex-start' }} />
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.amount, { color: tx.direction === 'IN' ? colors.successStrong : colors.ink }]}>{sign}{money}</Text>
        <StatusPill label={txBadgeLabel(tx.status)} tone={txStatusTone(tx.status)} />
      </View>
    </View>
  );
}

export function RequestRow({ r, onReview, onCancel }: { r: PaymentRequest; onReview?: (r: PaymentRequest) => void; onCancel?: (r: PaymentRequest) => void }) {
  const money = formatMoney(Number(r.amount), r.currency);
  const who = r.direction === 'INCOMING' ? `From ${r.requesterName}` : r.targetPayerName ? `To ${r.targetPayerName}` : 'Open request';
  return (
    <View style={styles.row} accessible accessibilityLabel={`${money} for ${r.purpose}. ${who}. ${requestStatusLabel(r.status)}. Simulated.`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{money} — {r.purpose}</Text>
        <Text style={styles.rowSub}>{who} · {formatWhen(r.createdAt)} · simulated</Text>
        <View style={{ flexDirection: 'row', gap: spacing[2], marginTop: spacing[1] }}>
          {onReview && r.direction === 'INCOMING' && r.canPay && r.code ? <Button label="Review" onPress={() => onReview(r)} /> : null}
          {onCancel && r.canCancel ? <Button label="Cancel" variant="ghost" onPress={() => onCancel(r)} /> : null}
        </View>
      </View>
      <StatusPill label={requestStatusLabel(r.status)} tone={requestStatusTone(r.status)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing[3], paddingVertical: spacing[3], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowTitle: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: fontSize.xs, color: colors.muted, marginTop: 2 },
  amount: { fontSize: fontSize.base, fontWeight: '700', marginBottom: 4 },
  pill: { borderRadius: radius.full, paddingHorizontal: spacing[2], paddingVertical: 2, alignSelf: 'flex-start' },
  pillText: { fontSize: fontSize.xs, fontWeight: '600' },
});
