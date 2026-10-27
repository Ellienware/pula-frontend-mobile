import { apiRequest } from '../lib/apiClient';
import type { SellerSettlement, SellerSettlementSummary, SettlementExplanation } from '../types/settlement';

/** Seller-side, own business only (other ids answer 404). Admin finance lives on the web. */
export const settlementApi = {
  mine: () => apiRequest<SellerSettlement[]>('/marketplace/settlements/mine'),
  summary: () => apiRequest<SellerSettlementSummary>('/marketplace/settlements/mine/summary'),
  explain: (id: string) => apiRequest<SettlementExplanation>(`/marketplace/settlements/mine/${id}/explain`),
};
