import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { businessApi, businessScope, walletApi, type WalletScope } from '../services/walletApi';
import type { BusinessOverview } from '../types/wallet';

export interface ScopeState {
  scope: WalletScope | null;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  /** Present for a business wallet: its name and the signed-in user's role. */
  business: BusinessOverview | null;
  /** The business wallet id from the route (undefined for the personal wallet). */
  walletParam: string | undefined;
}

/**
 * Which wallet a screen acts on: the personal wallet, or the business wallet named by the `wallet` route param (BW-...).
 * Permissions come from the server; they only decide which buttons to show, the server enforces every one.
 */
export function useWalletScope(): ScopeState {
  const { wallet } = useLocalSearchParams<{ wallet?: string }>();
  const walletParam = typeof wallet === 'string' && wallet.length > 0 ? wallet : undefined;
  const q = useQuery({
    queryKey: ['wallet', 'business-overview', walletParam],
    queryFn: () => businessApi.overview(walletParam as string),
    enabled: !!walletParam,
  });
  const scope = useMemo<WalletScope | null>(() => {
    if (!walletParam) return walletApi;
    return q.data ? businessScope(walletParam, q.data.permissions) : null;
  }, [walletParam, q.data]);
  return {
    scope,
    loading: !!walletParam && q.isLoading,
    failed: !!walletParam && (q.isError || (!q.isLoading && !q.data)),
    retry: () => { q.refetch(); },
    business: q.data ?? null,
    walletParam,
  };
}
