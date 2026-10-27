import { apiRequest } from '../lib/apiClient';

/**
 * Transaction-risk outcomes (Phase 7). The BACKEND decides; this only translates its structured error for display. The message
 * is server-written, non-accusatory and free of thresholds. A "step-up" is an authenticated user's re-confirmation recorded by
 * the server; nothing here can allow or skip a payment.
 */
export type RiskKind = 'STEP_UP' | 'REVIEW' | 'BLOCKED' | 'RETRY';
export interface RiskOutcome { code: string; kind: RiskKind; assessmentId: string | null; message: string }

const KINDS: Record<string, RiskKind> = {
  RISK_STEP_UP_REQUIRED: 'STEP_UP',
  RISK_REVIEW_PENDING: 'REVIEW',
  RISK_BLOCKED: 'BLOCKED',
  RISK_ASSESSMENT_EXPIRED: 'RETRY',
  RISK_REASSESSMENT_REQUIRED: 'RETRY',
  RISK_UNAVAILABLE: 'RETRY',
  RISK_CONTEXT_MISMATCH: 'BLOCKED',
  RISK_NOT_ASSESSED: 'RETRY',
};

export function parseRiskError(e: unknown): RiskOutcome | null {
  const raw = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  const [code, id, ...rest] = raw.split('|');
  const kind = KINDS[code];
  if (!kind) return null;
  return { code, kind, assessmentId: id || null, message: rest.join('|') || 'We could not complete the safety check for this payment. Nothing was charged.' };
}

export function friendlyError(e: unknown, fallback = 'Something went wrong. Check your connection and try again.'): string {
  return parseRiskError(e)?.message ?? (e instanceof Error ? e.message : fallback);
}

export const riskApi = {
  confirmStepUp: (assessmentId: string, amount: number, currency: string) =>
    apiRequest<unknown>(`/risk/assessments/${encodeURIComponent(assessmentId)}/confirm-step-up`, { method: 'POST', body: { amount, currency } }),
};
