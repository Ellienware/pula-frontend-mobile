import { apiRequest } from '../lib/apiClient';
import type { PageResponse } from '../types/api';

/** A payment receipt. Receipts in PULA record SIMULATED payments only. */
export interface ReceiptResponse {
  id: string;
  receiptNumber: string;
  payerName: string;
  payeeLabel: string;
  description: string;
  amount: number;
  currency: string;
  status: string;
  providerReference: string | null;
  createdAt: string;
}

export const receiptsApi = {
  mine: (size = 50) => apiRequest<PageResponse<ReceiptResponse>>('/receipts', { query: { size } }),
};
