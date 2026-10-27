import { apiRequest } from '../lib/apiClient';
import type {
  BusinessCashFlowSummary,
  BusinessIncomeEntry,
  BusinessExpenseEntry,
} from '../types/api';

export const cashFlowApi = {
  summary(from?: string, to?: string) {
    const q: Record<string, string> = {};
    if (from) q.from = from;
    if (to) q.to = to;
    return apiRequest<BusinessCashFlowSummary>('/cashflow/summary', { query: Object.keys(q).length ? q : undefined });
  },
  recordIncome(req: { amount: number; currency: string; receivedDate: string; description?: string; category?: string }) {
    return apiRequest<BusinessIncomeEntry>('/cashflow/income', { method: 'POST', body: req });
  },
  deleteIncome(id: string) {
    return apiRequest<void>(`/cashflow/income/${id}`, { method: 'DELETE' });
  },
  recordExpense(req: { amount: number; currency: string; incurredDate: string; description?: string; category: string }) {
    return apiRequest<BusinessExpenseEntry>('/cashflow/expenses', { method: 'POST', body: req });
  },
  deleteExpense(id: string) {
    return apiRequest<void>(`/cashflow/expenses/${id}`, { method: 'DELETE' });
  },
};
