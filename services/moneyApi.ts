import { apiRequest } from '../lib/apiClient';
import type {
  FinancialProfileResponse,
  UpdateFinancialProfileRequest,
  IncomeRecordResponse,
  CreateIncomeRecordRequest,
  IncomeSummaryResponse,
  BudgetResponse,
  CreateOrUpdateBudgetRequest,
  AssessAffordabilityRequest,
  AffordabilityAssessmentResponse,
  CalculateLoanRequest,
  LoanCalculationResponse,
  AssessScamRequest,
  ScamAssessmentResponse,
} from '../types/api';

export const moneyApi = {
  getProfile() {
    return apiRequest<FinancialProfileResponse>('/money/profile');
  },
  updateProfile(req: UpdateFinancialProfileRequest) {
    return apiRequest<FinancialProfileResponse>('/money/profile', { method: 'PUT', body: req });
  },

  listIncome() {
    return apiRequest<IncomeRecordResponse[]>('/money/income');
  },
  addIncome(req: CreateIncomeRecordRequest) {
    return apiRequest<IncomeRecordResponse>('/money/income', { method: 'POST', body: req });
  },
  deleteIncome(recordId: string) {
    return apiRequest<void>(`/money/income/${recordId}`, { method: 'DELETE' });
  },
  incomeSummary() {
    return apiRequest<IncomeSummaryResponse>('/money/income/summary');
  },

  getBudget() {
    return apiRequest<BudgetResponse>('/money/budget');
  },
  saveBudget(req: CreateOrUpdateBudgetRequest) {
    return apiRequest<BudgetResponse>('/money/budget', { method: 'PUT', body: req });
  },

  checkAffordability(req: AssessAffordabilityRequest) {
    return apiRequest<AffordabilityAssessmentResponse>('/money/affordability', { method: 'POST', body: req });
  },
  affordabilityHistory() {
    return apiRequest<AffordabilityAssessmentResponse[]>('/money/affordability');
  },

  calculateLoan(req: CalculateLoanRequest) {
    return apiRequest<LoanCalculationResponse>('/money/credit', { method: 'POST', body: req });
  },
  creditHistory() {
    return apiRequest<LoanCalculationResponse[]>('/money/credit');
  },

  checkScam(req: AssessScamRequest) {
    return apiRequest<ScamAssessmentResponse>('/money/scams', { method: 'POST', body: req });
  },
  scamHistory() {
    return apiRequest<ScamAssessmentResponse[]>('/money/scams');
  },
};
