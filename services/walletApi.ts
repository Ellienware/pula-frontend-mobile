import { ApiError, apiRequest, NetworkError } from '../lib/apiClient';
import type { ErrorLike } from '../lib/walletLogic';
import type {
  BusinessAccess, BusinessMember, BusinessOverview, BusinessPermission, BusinessRole,
  PaymentRequest, PaymentResult, Recipient, TransactionFilter, WalletOverview, WalletPage, WalletTransaction,
} from '../types/wallet';

const W = '/money/wallet';
const BW = '/money/business-wallets';

/**
 * The operations the wallet screens need, for a PERSONAL wallet (`walletApi`) and for ONE BUSINESS wallet (`businessScope`).
 * Screens take a scope, so the same reviewed money flows serve both; the server decides access.
 */
export interface WalletScope {
  readonly kind: 'personal' | 'business';
  readonly permissions: readonly BusinessPermission[];
  /** Stable key for caching: 'personal' or the business wallet id. */
  readonly key: string;
  overview(): Promise<WalletOverview>;
  transactions(page?: number, filter?: TransactionFilter, size?: number): Promise<WalletPage<WalletTransaction>>;
  demoFunding(amount: string, key: string): Promise<WalletTransaction>;
  lookupRecipient(identifier: string): Promise<Recipient>;
  transfer(recipientId: string, amount: string, key: string): Promise<WalletTransaction>;
  requestWithdrawal(amount: string, key: string): Promise<WalletTransaction>;
  cancelWithdrawal(reference: string): Promise<WalletTransaction>;
  createRequest(amount: string, purpose: string, payerRecipientId?: string, expiresInMinutes?: number): Promise<PaymentRequest>;
  requests(box: 'outgoing' | 'incoming', page?: number): Promise<WalletPage<PaymentRequest>>;
  cancelRequest(requestId: string): Promise<PaymentRequest>;
}

const ALL_PERMISSIONS: BusinessPermission[] = ['VIEW', 'REQUEST', 'SEND', 'WITHDRAW', 'FUND', 'MANAGE_MEMBERS'];

/** Turns an ApiError/NetworkError into the shape describeWalletError understands (server `code`, HTTP status). */
export function walletErrorOf(err: unknown): ErrorLike {
  if (err instanceof ApiError) {
    const body = err.body as { code?: unknown } | undefined;
    return { status: err.status, code: typeof body?.code === 'string' ? body.code : undefined, message: err.message };
  }
  if (err instanceof NetworkError) return { message: err.message };
  return {};
}

/**
 * Client for the PULA Money DEMO wallet, the same /api/money/wallet/* backend the web app uses. It never computes a
 * balance and never sends an owner id; the server derives the user from the session token. Every money-changing call
 * is made exactly once per user confirmation (apiRequest never silently retries a POST).
 */
export const walletApi = {
  kind: 'personal' as const,
  key: 'personal',
  permissions: ALL_PERMISSIONS as readonly BusinessPermission[],
  overview: () => apiRequest<WalletOverview>(W),
  transactions: (page = 0, filter: TransactionFilter = {}, size = 20) =>
    apiRequest<WalletPage<WalletTransaction>>(`${W}/transactions`, { query: { page, size, ...filter } }),
  demoFunding: (amount: string, key: string) =>
    apiRequest<WalletTransaction>(`${W}/demo-funding`, { method: 'POST', body: { amount }, idempotencyKey: key }),
  lookupRecipient: (identifier: string) => apiRequest<Recipient>(`${W}/recipients/lookup`, { method: 'POST', body: { identifier } }),
  transfer: (recipientId: string, amount: string, key: string) =>
    apiRequest<WalletTransaction>(`${W}/transfers`, { method: 'POST', body: { recipientId, amount }, idempotencyKey: key }),
  requestWithdrawal: (amount: string, key: string) =>
    apiRequest<WalletTransaction>(`${W}/withdrawals`, { method: 'POST', body: { amount }, idempotencyKey: key }),
  cancelWithdrawal: (reference: string) =>
    apiRequest<WalletTransaction>(`${W}/withdrawals/${encodeURIComponent(reference)}/cancel`, { method: 'POST' }),
  createRequest: (amount: string, purpose: string, payerRecipientId?: string, expiresInMinutes?: number) =>
    apiRequest<PaymentRequest>(`${W}/payment-requests`, {
      method: 'POST', body: { amount, purpose, payerRecipientId: payerRecipientId || undefined, expiresInMinutes },
    }),
  requests: (box: 'outgoing' | 'incoming', page = 0) =>
    apiRequest<WalletPage<PaymentRequest>>(`${W}/payment-requests`, { query: { box, page, size: 20 } }),
  /** Review a scanned/pasted code. Read-only for funds. */
  resolveCode: (code: string) => apiRequest<PaymentRequest>(`${W}/payment-requests/resolve`, { method: 'POST', body: { code } }),
  /** The explicit confirmation; amount/currency are what the user reviewed and the server re-checks them. */
  payRequest: (code: string, expectedAmount: string, expectedCurrency: string) =>
    apiRequest<PaymentResult>(`${W}/payment-requests/pay`, { method: 'POST', body: { code, expectedAmount, expectedCurrency } }),
  rejectRequest: (code: string) => apiRequest<PaymentRequest>(`${W}/payment-requests/reject`, { method: 'POST', body: { code } }),
  cancelRequest: (requestId: string) =>
    apiRequest<PaymentRequest>(`${W}/payment-requests/${encodeURIComponent(requestId)}/cancel`, { method: 'POST' }),
};

/** Business wallets the signed-in user can act on (owner or delegated member). */
export const businessApi = {
  list: () => apiRequest<BusinessAccess[]>(BW),
  overview: (walletId: string) => apiRequest<BusinessOverview>(`${BW}/${encodeURIComponent(walletId)}`),
  members: (walletId: string) => apiRequest<BusinessMember[]>(`${BW}/${encodeURIComponent(walletId)}/members`),
  addMember: (walletId: string, identifier: string, role: Exclude<BusinessRole, 'OWNER'>) =>
    apiRequest<BusinessMember>(`${BW}/${encodeURIComponent(walletId)}/members`, { method: 'POST', body: { identifier, role } }),
  changeRole: (walletId: string, memberId: string, role: Exclude<BusinessRole, 'OWNER'>) =>
    apiRequest<BusinessMember>(`${BW}/${encodeURIComponent(walletId)}/members/${encodeURIComponent(memberId)}`, { method: 'PUT', body: { role } }),
  removeMember: (walletId: string, memberId: string) =>
    apiRequest<void>(`${BW}/${encodeURIComponent(walletId)}/members/${encodeURIComponent(memberId)}`, { method: 'DELETE' }),
};

/** A scope bound to one business wallet. `permissions` come from the server (businessApi.overview) and only shape the UI. */
export function businessScope(walletId: string, permissions: readonly BusinessPermission[]): WalletScope {
  const base = `${BW}/${encodeURIComponent(walletId)}`;
  return {
    kind: 'business',
    key: walletId,
    permissions,
    overview: () => apiRequest<BusinessOverview>(base).then((o) => o.wallet),
    transactions: (page = 0, filter: TransactionFilter = {}, size = 20) =>
      apiRequest<WalletPage<WalletTransaction>>(`${base}/transactions`, { query: { page, size, ...filter } }),
    demoFunding: (amount, key) => apiRequest<WalletTransaction>(`${base}/demo-funding`, { method: 'POST', body: { amount }, idempotencyKey: key }),
    lookupRecipient: (identifier) => apiRequest<Recipient>(`${base}/recipients/lookup`, { method: 'POST', body: { identifier } }),
    transfer: (recipientId, amount, key) =>
      apiRequest<WalletTransaction>(`${base}/transfers`, { method: 'POST', body: { recipientId, amount }, idempotencyKey: key }),
    requestWithdrawal: (amount, key) =>
      apiRequest<WalletTransaction>(`${base}/withdrawals`, { method: 'POST', body: { amount }, idempotencyKey: key }),
    cancelWithdrawal: (reference) =>
      apiRequest<WalletTransaction>(`${base}/withdrawals/${encodeURIComponent(reference)}/cancel`, { method: 'POST' }),
    createRequest: (amount, purpose, payerRecipientId, expiresInMinutes) =>
      apiRequest<PaymentRequest>(`${base}/payment-requests`, {
        method: 'POST', body: { amount, purpose, payerRecipientId: payerRecipientId || undefined, expiresInMinutes },
      }),
    // A business has no "requests for me" inbox: customers pay it through the normal pay-a-code flow.
    requests: (box, page = 0) => box === 'incoming'
      ? Promise.resolve({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 })
      : apiRequest<WalletPage<PaymentRequest>>(`${base}/payment-requests`, { query: { page, size: 20 } }),
    cancelRequest: (requestId) =>
      apiRequest<PaymentRequest>(`${base}/payment-requests/${encodeURIComponent(requestId)}/cancel`, { method: 'POST' }),
  };
}
