import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../constants/theme';
import { branchApi } from '../services/branchApi';
import type { Branch } from '../types/branch';
import { Button } from './Button';
import { Card } from './Card';
import { formatMoney } from './MoneyDisplay';
import { ErrorState, LoadingState } from './States';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/**
 * Branch stock for non-food products. Central stock is the business pool; a branch holds an allocation from it. Only the owner moves stock
 * to/from the pool; a transfer needs the stock permission at both branches. The backend enforces all of it; buttons only follow the role.
 */
export function BranchStockSection({ branch, siblings }: { branch: Branch; siblings: Branch[] }) {
  const queryClient = useQueryClient();
  const perms = new Set(branch.yourPermissions);
  const isOwner = branch.yourRole === 'OWNER';
  const canPrice = perms.has('MANAGE_PRICES') && branch.status !== 'CLOSED';
  const canMove = perms.has('MANAGE_STOCK') && branch.status !== 'CLOSED';
  const key = ['branch-stock', branch.businessId, branch.id];
  const stock = useQuery({ queryKey: key, queryFn: () => branchApi.stock(branch.businessId, branch.id), retry: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [price, setPrice] = useState<Record<string, string>>({});
  const [dest, setDest] = useState<Record<string, string>>({});
  const others = siblings.filter((b) => b.id !== branch.id && b.status === 'ACTIVE');
  const n = (p: string) => Math.max(0, Math.floor(Number(qty[p] ?? '')));

  async function act(fn: () => Promise<unknown>) {
    if (busy) return; // blocks double taps
    setBusy(true); setErr(null);
    try { await fn(); await queryClient.invalidateQueries({ queryKey: key }); } catch (e) { setErr(message(e)); } finally { setBusy(false); }
  }

  if (stock.isLoading) return <LoadingState />;
  if (stock.isError) return <Card><Text style={styles.title}>Stock & prices</Text><ErrorState message={message(stock.error)} onRetry={() => stock.refetch()} /></Card>;
  return (
    <Card>
      <Text style={styles.title}>Stock & prices at this branch</Text>
      <Text style={styles.muted}>Customers can buy an item here only if it is switched on and in stock. Stock moved here comes out of your central stock. Demo wallet payments are simulated.</Text>
      {err && <Text style={styles.error}>{err}</Text>}
      {stock.data?.length === 0 && <Text style={styles.muted}>No products yet. Add products to your catalogue first.</Text>}
      {stock.data?.map((it) => (
        <View key={it.productId} style={styles.item}>
          <Text style={styles.name}>{it.productName}</Text>
          <Text style={styles.muted}>
            {it.available ? 'On sale here' : 'Not sold here'} · {it.quantity} here{it.centralStock != null ? ` · ${it.centralStock} central` : ''} · {formatMoney(it.effectivePrice, it.currency)}{it.priceOverride != null ? ' (branch price)' : ''}
          </Text>
          {canPrice && (
            <>
              <Button label={it.available ? 'Stop selling here' : 'Sell here'} variant="secondary" disabled={busy}
                onPress={() => act(() => branchApi.setItem(branch.businessId, branch.id, it.productId, { available: !it.available }))} />
              <TextInput accessibilityLabel="Branch price" style={styles.input} placeholder="Branch price" keyboardType="decimal-pad" value={price[it.productId] ?? ''}
                onChangeText={(v) => setPrice((p) => ({ ...p, [it.productId]: v }))} />
              <Button label="Set branch price" variant="secondary" disabled={busy || !Number(price[it.productId])}
                onPress={() => act(() => branchApi.setItem(branch.businessId, branch.id, it.productId, { priceOverride: Number(price[it.productId]) }))} />
              {it.priceOverride != null && <Button label="Use catalogue price" variant="ghost" disabled={busy}
                onPress={() => act(() => branchApi.setItem(branch.businessId, branch.id, it.productId, { clearPriceOverride: true }))} />}
            </>
          )}
          {(isOwner || canMove) && branch.status !== 'CLOSED' && (
            <>
              <TextInput accessibilityLabel="Quantity" style={styles.input} placeholder="Quantity" keyboardType="number-pad" value={qty[it.productId] ?? ''}
                onChangeText={(v) => setQty((p) => ({ ...p, [it.productId]: v }))} />
              {isOwner && branch.status === 'ACTIVE' && <Button label="Add from central stock" disabled={busy || n(it.productId) < 1}
                onPress={() => act(() => branchApi.allocate(branch.businessId, branch.id, it.productId, n(it.productId)))} />}
              {isOwner && <Button label="Return to central" variant="secondary" disabled={busy || n(it.productId) < 1}
                onPress={() => act(() => branchApi.returnToCentral(branch.businessId, branch.id, it.productId, n(it.productId)))} />}
              {canMove && others.length > 0 && (
                <>
                  <Text style={styles.muted}>Transfer to:</Text>
                  <View style={styles.chips}>
                    {others.map((o) => (
                      <Button key={o.id} label={o.name} variant={dest[it.productId] === o.id ? 'primary' : 'secondary'}
                        onPress={() => setDest((p) => ({ ...p, [it.productId]: o.id }))} />
                    ))}
                  </View>
                  <Button label="Transfer" variant="secondary" disabled={busy || n(it.productId) < 1 || !dest[it.productId]}
                    onPress={() => act(() => branchApi.transfer(branch.businessId, branch.id, dest[it.productId], it.productId, n(it.productId)))} />
                </>
              )}
            </>
          )}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  name: { fontSize: fontSize.base, fontWeight: '600', color: colors.ink },
  muted: { fontSize: fontSize.sm, color: colors.muted },
  error: { color: colors.dangerStrong, fontSize: fontSize.sm },
  item: { gap: spacing[2], borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing[2], marginTop: spacing[2] },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing[2], fontSize: fontSize.md, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});
