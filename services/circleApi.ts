import { apiRequest } from '../lib/apiClient';
import type {
  ActivityResponse,
  AddMemberRequest,
  CircleResponse,
  ContributeRequest,
  ContributionResponse,
  CreateCircleRequest,
  CreateGoalRequest,
  CreatePaymentRequestRequest,
  CreateRecurringRequest,
  ExpenseResponse,
  GoalResponse,
  MemberResponse,
  PaymentRequestResponse,
  RecurringPlanResponse,
} from '../types/api';

export const circleApi = {
  list() {
    return apiRequest<CircleResponse[]>('/circles');
  },
  create(req: CreateCircleRequest) {
    return apiRequest<CircleResponse>('/circles', { method: 'POST', body: req });
  },
  get(circleId: string) {
    return apiRequest<CircleResponse>(`/circles/${circleId}`);
  },

  // Members
  members(circleId: string) {
    return apiRequest<MemberResponse[]>(`/circles/${circleId}/members`);
  },
  addMember(circleId: string, req: AddMemberRequest) {
    return apiRequest<MemberResponse>(`/circles/${circleId}/members`, { method: 'POST', body: req });
  },

  // Contributions
  contributions(circleId: string) {
    return apiRequest<ContributionResponse[]>(`/circles/${circleId}/contributions`);
  },
  contribute(circleId: string, req: ContributeRequest) {
    return apiRequest<ContributionResponse>(`/circles/${circleId}/contributions`, { method: 'POST', body: req });
  },

  // Payment requests
  paymentRequests(circleId: string) {
    return apiRequest<PaymentRequestResponse[]>(`/circles/${circleId}/payment-requests`);
  },
  createPaymentRequest(circleId: string, req: CreatePaymentRequestRequest) {
    return apiRequest<PaymentRequestResponse>(`/circles/${circleId}/payment-requests`, {
      method: 'POST',
      body: req,
    });
  },

  // Goals
  goals(circleId: string) {
    return apiRequest<GoalResponse[]>(`/circles/${circleId}/goals`);
  },
  createGoal(circleId: string, req: CreateGoalRequest) {
    return apiRequest<GoalResponse>(`/circles/${circleId}/goals`, { method: 'POST', body: req });
  },
  closeGoal(circleId: string, goalId: string) {
    return apiRequest<GoalResponse>(`/circles/${circleId}/goals/${goalId}/close`, { method: 'POST' });
  },

  // Expenses
  expenses(circleId: string) {
    return apiRequest<ExpenseResponse[]>(`/circles/${circleId}/expenses`);
  },
  // Creating, editing, responding to and settling expenses lives in services/splitBillApi.ts

  // Recurring
  recurring(circleId: string) {
    return apiRequest<RecurringPlanResponse[]>(`/circles/${circleId}/recurring`);
  },
  createRecurring(circleId: string, req: CreateRecurringRequest) {
    return apiRequest<RecurringPlanResponse>(`/circles/${circleId}/recurring`, { method: 'POST', body: req });
  },
  generateRecurringPeriod(circleId: string, planId: string) {
    return apiRequest<RecurringPlanResponse>(`/circles/${circleId}/recurring/${planId}/generate`, { method: 'POST' });
  },
  pauseRecurring(circleId: string, planId: string) {
    return apiRequest<RecurringPlanResponse>(`/circles/${circleId}/recurring/${planId}/pause`, { method: 'POST' });
  },
  resumeRecurring(circleId: string, planId: string) {
    return apiRequest<RecurringPlanResponse>(`/circles/${circleId}/recurring/${planId}/resume`, { method: 'POST' });
  },
  cancelRecurring(circleId: string, planId: string) {
    return apiRequest<RecurringPlanResponse>(`/circles/${circleId}/recurring/${planId}/cancel`, { method: 'POST' });
  },
  payDue(circleId: string, dueId: string) {
    return apiRequest<RecurringPlanResponse>(`/circles/${circleId}/recurring/dues/${dueId}/pay`, { method: 'POST' });
  },

  // Activity
  activity(circleId: string) {
    return apiRequest<ActivityResponse[]>(`/circles/${circleId}/activity`);
  },
};
