import { apiRequest } from '../lib/apiClient';
import type {
  StokvelContributionStatusView, StokvelGoalProgress, StokvelOverview, StokvelRequest, StokvelRotation,
} from '../types/stokvel';

const base = (id: string) => `/stokvels/${id}`;

export const stokvelApi = {
  overview: (id: string) => apiRequest<StokvelOverview>(base(id)),
  progress: (id: string) => apiRequest<StokvelGoalProgress>(`${base(id)}/progress`),
  contributionStatus: (id: string) => apiRequest<StokvelContributionStatusView>(`${base(id)}/contributions/status`),
  /** Only the amount comes from the client; the server picks the period and validates everything. */
  contribute: (id: string, amount: number, idempotencyKey: string) =>
    apiRequest<unknown>(`${base(id)}/contributions`, { method: 'POST', body: { amount, idempotencyKey } }),
  rotation: (id: string) => apiRequest<StokvelRotation>(`${base(id)}/rotation`),
  recordPayout: (id: string, expectedCycleNumber: number) =>
    apiRequest<StokvelRotation>(`${base(id)}/rotation/payouts`, { method: 'POST', body: { expectedCycleNumber } }),
  requests: (id: string) => apiRequest<StokvelRequest[]>(`${base(id)}/requests`),
  approve: (id: string, rid: string) =>
    apiRequest<StokvelRequest>(`${base(id)}/requests/${rid}/approve`, { method: 'POST', body: {} }),
  reject: (id: string, rid: string) =>
    apiRequest<StokvelRequest>(`${base(id)}/requests/${rid}/reject`, { method: 'POST', body: {} }),
  cancel: (id: string, rid: string) =>
    apiRequest<StokvelRequest>(`${base(id)}/requests/${rid}/cancel`, { method: 'POST', body: {} }),
};
