import { apiRequest } from '../lib/apiClient';
import type { BusinessJourney, CashFlowTrendPoint, DriverPayoutResponse, FundingReadiness, PageResponse, PoolInvite, PoolMember } from '../types/api';

export const fundingApi = {
  readiness() { return apiRequest<FundingReadiness>('/funding-readiness'); },
};

export const payoutApi = {
  mine() { return apiRequest<PageResponse<DriverPayoutResponse>>('/payouts/mine'); },
};

export const journeyApi = {
  get() { return apiRequest<BusinessJourney>('/business/journey'); },
};

export const trendApi = {
  get(granularity: 'month' | 'week') {
    return apiRequest<CashFlowTrendPoint[]>(`/cashflow/trend?granularity=${granularity}&periods=${granularity === 'week' ? 8 : 6}`);
  },
};

export const poolApi = {
  members() { return apiRequest<PoolMember[]>('/stock/pool/members'); },
  add(phoneNumber: string) { return apiRequest<PoolMember>('/stock/pool/members', { method: 'POST', body: { phoneNumber } }); },
  remove(id: string) { return apiRequest<PoolMember>(`/stock/pool/members/${id}`, { method: 'DELETE' }); },
  invites() { return apiRequest<PoolInvite[]>('/drivers/me/pool-invites'); },
  respond(id: string, accept: boolean) {
    return apiRequest<void>(`/drivers/me/pool-invites/${id}/${accept ? 'accept' : 'decline'}`, { method: 'POST' });
  },
};
