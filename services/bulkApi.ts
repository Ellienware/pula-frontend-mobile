import { apiRequest } from '../lib/apiClient';
import type { CreateGroupRequest } from '../lib/bulkCreateLogic';
import type {
  BulkAllocation, BulkConfirmOutcome, BulkEvent, BulkFulfilmentMethod, BulkGroupDetail, BulkGroupSummary, BulkPage, BulkQuote,
} from '../types/bulk';

const g = (id: string) => `/bulk/groups/${encodeURIComponent(id)}`;

/**
 * Bulk purchasing. Same endpoints and rules as the web app. Nothing here computes a price: quantities (and the price being
 * acknowledged) go up, server-computed prices come back. Payment is NOT here: each business pays its own allocation through
 * the existing stock-order payment flow.
 */
export const bulkApi = {
  open: (page = 0) => apiRequest<BulkPage<BulkGroupSummary>>('/bulk/groups', { query: { page, size: 20 } }),
  mine: (page = 0) => apiRequest<BulkPage<BulkGroupSummary>>('/bulk/groups/mine', { query: { page, size: 20 } }),
  myAllocations: (page = 0) => apiRequest<BulkPage<BulkAllocation>>('/bulk/allocations/mine', { query: { page, size: 20 } }),
  /** Starts a draft group. The server validates the supplier minimum and permissions; no price is sent. */
  create: (body: CreateGroupRequest) => apiRequest<BulkGroupDetail>('/bulk/groups', { method: 'POST', body }),
  get: (id: string) => apiRequest<BulkGroupDetail>(g(id)),
  refresh: (id: string) => apiRequest<BulkGroupDetail>(`${g(id)}/refresh`, { method: 'POST' }),
  events: (id: string) => apiRequest<BulkPage<BulkEvent>>(`${g(id)}/events`, { query: { size: 50 } }),
  quote: (id: string, packs: number, fulfilmentMethod?: BulkFulfilmentMethod) =>
    apiRequest<BulkQuote>(`${g(id)}/quote`, { query: { packs, fulfilmentMethod } }),
  join: (id: string, requestedPacks: number, fulfilmentMethod: BulkFulfilmentMethod, deliveryAddress?: string) =>
    apiRequest<BulkAllocation>(`${g(id)}/join`, { method: 'POST', body: { requestedPacks, fulfilmentMethod, deliveryAddress: deliveryAddress ?? null } }),
  updateAllocation: (id: string, requestedPacks: number) =>
    apiRequest<BulkAllocation>(`${g(id)}/allocation`, { method: 'PATCH', body: { requestedPacks } }),
  confirm: (id: string, acceptedPacks: number, acceptedPricePerPack: number) =>
    apiRequest<BulkConfirmOutcome>(`${g(id)}/allocation/confirm`, { method: 'POST', body: { acceptedPacks, acceptedPricePerPack } }),
  withdraw: (id: string) => apiRequest<BulkAllocation>(`${g(id)}/allocation/withdraw`, { method: 'POST' }),
  reportIssue: (id: string, type: 'DAMAGED' | 'MISSING' | 'PARTIAL_DELIVERY', packs: number, note?: string) =>
    apiRequest<BulkAllocation>(`${g(id)}/allocation/issues`, { method: 'POST', body: { type, packs, note: note ?? null } }),
};
