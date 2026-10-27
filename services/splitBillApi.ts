import { apiRequest } from '../lib/apiClient';
import type {
  ConfirmBody, CreateExpenseRequest, ExpenseEvent, ExpenseObligation, ExpensePreview, ExpenseResponse, ExpenseSettlement,
} from '../types/splitBill';

const base = (circleId: string) => `/circles/${circleId}/expenses`;
const post = <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body: body ?? {} });

/** Split bills. Every settlement is SIMULATED demo-wallet value; pay/refund need an explicit confirm and the reviewed amount. */
export const splitBillApi = {
  preview: (circleId: string, body: CreateExpenseRequest) => post<ExpensePreview>(`${base(circleId)}/preview`, body),
  /** A retried create with the same key returns the first expense instead of making a second one. */
  create: (circleId: string, body: CreateExpenseRequest, idempotencyKey: string) =>
    apiRequest<ExpenseResponse>(base(circleId), { method: 'POST', body, idempotencyKey }),
  update: (circleId: string, expenseId: string, expectedRevision: number, body: CreateExpenseRequest) =>
    apiRequest<ExpenseResponse>(`${base(circleId)}/${expenseId}`, { method: 'PUT', body: { expectedRevision, ...body } }),
  cancel: (circleId: string, expenseId: string, note?: string) => post<ExpenseResponse>(`${base(circleId)}/${expenseId}/cancel`, { note }),

  get: (expenseId: string) => apiRequest<ExpenseResponse>(`/split-bills/expenses/${expenseId}`),
  history: (expenseId: string) => apiRequest<ExpenseEvent[]>(`/split-bills/expenses/${expenseId}/history`),
  mine: (role: 'OWE' | 'OWED') => apiRequest<ExpenseObligation[]>('/split-bills/mine', { query: { role } }),

  accept: (shareId: string, note?: string) => post<ExpenseResponse>(`/split-bills/shares/${shareId}/accept`, { note }),
  dispute: (shareId: string, note: string) => post<ExpenseResponse>(`/split-bills/shares/${shareId}/dispute`, { note }),
  decline: (shareId: string, note?: string) => post<ExpenseResponse>(`/split-bills/shares/${shareId}/decline`, { note }),
  reopen: (shareId: string, note?: string) => post<ExpenseResponse>(`/split-bills/shares/${shareId}/reopen`, { note }),
  markReceived: (shareId: string) => post<ExpenseResponse>(`/split-bills/shares/${shareId}/mark-received`),
  retractReceived: (shareId: string) => post<ExpenseResponse>(`/split-bills/shares/${shareId}/retract-received`),
  pay: (shareId: string, body: ConfirmBody) => post<ExpenseSettlement>(`/split-bills/shares/${shareId}/pay`, body),
  refund: (shareId: string, body: ConfirmBody) => post<ExpenseSettlement>(`/split-bills/shares/${shareId}/refund`, body),
};
