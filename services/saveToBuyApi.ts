import { apiRequest } from '../lib/apiClient';
import type { EligibleGoal, SaveToBuyInsights, SaveToBuyVertical, SaveToBuyView } from '../types/saveToBuy';

export const saveToBuyApi = {
  goals: (all = false) => apiRequest<EligibleGoal[]>(`/save-to-buy/goals${all ? '?all=true' : ''}`),
  designate: (goalId: string, vertical: SaveToBuyVertical, purpose?: string) =>
    apiRequest<EligibleGoal>(`/save-to-buy/goals/${goalId}/intent`, { method: 'PUT', body: { vertical, purpose } }),
  create: (body: {
    goalId: string; purpose: string; requestedAmount: number; namedBuyerUserId?: string; idempotencyKey?: string;
  }) => apiRequest<SaveToBuyView>('/save-to-buy', { method: 'POST', body }),
  mine: () => apiRequest<SaveToBuyView[]>('/save-to-buy'),
  forCircle: (circleId: string) => apiRequest<SaveToBuyView[]>(`/save-to-buy/circle/${circleId}`),
  confirm: (id: string) => apiRequest<SaveToBuyView>(`/save-to-buy/${id}/confirm`, { method: 'POST', body: {} }),
  submit: (id: string) => apiRequest<SaveToBuyView>(`/save-to-buy/${id}/submit`, { method: 'POST', body: {} }),
  cancel: (id: string) => apiRequest<SaveToBuyView>(`/save-to-buy/${id}/cancel`, { method: 'POST', body: {} }),
  complete: (id: string, reference: string) =>
    apiRequest<SaveToBuyView>(`/save-to-buy/${id}/complete`, { method: 'POST', body: { reference } }),
  insights: (id: string) => apiRequest<SaveToBuyInsights>(`/save-to-buy/${id}/insights`),
};
