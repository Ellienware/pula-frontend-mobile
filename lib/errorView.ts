/**
 * Turns a failed request into a state a person can act on. Pure (no imports), so it is testable.
 * Callers pass plain facts (HTTP status, whether it was a network problem); a thin adapter in components/States.tsx reads
 * them off ApiError / NetworkError. It deliberately distinguishes "not allowed" from "broken", because they need different
 * responses: a branch member who lacks a permission should not be told to retry.
 */
export type FailureKind = 'forbidden' | 'not_found' | 'conflict' | 'rate_limited' | 'offline' | 'server' | 'unknown';

export interface FailureInput {
  status?: number | null;
  /** True when no answer arrived at all (offline, timeout). */
  network?: boolean;
}

export interface FailureView {
  kind: FailureKind;
  title: string;
  /** null = use the screen's own message. */
  message: string | null;
  /** Whether "Try again" can plausibly help. Never offered for a permission problem. */
  retryable: boolean;
}

export function describeFailure({ status, network }: FailureInput): FailureView {
  if (network) {
    return { kind: 'offline', title: "Can't reach PULA", message: 'Check your connection and try again. Nothing was changed by this screen.', retryable: true };
  }
  if (status === 403) {
    return { kind: 'forbidden', title: "You don't have access", message: "Your account isn't allowed to do this. If you think it should be, ask the business owner or an administrator.", retryable: false };
  }
  if (status === 404) {
    // A request for something that belongs to another business also comes back as "not found", by design.
    return { kind: 'not_found', title: "We couldn't find that", message: "It may have been removed, or it may not belong to your account.", retryable: false };
  }
  if (status === 409) {
    return { kind: 'conflict', title: 'This just changed', message: 'Someone or something updated this while you were working. Refresh to see the latest, then try again.', retryable: true };
  }
  if (status === 429) {
    return { kind: 'rate_limited', title: 'Too many attempts', message: 'Please wait a moment before trying again.', retryable: true };
  }
  if (typeof status === 'number' && status >= 500) {
    return { kind: 'server', title: 'PULA had a problem', message: null, retryable: true };
  }
  return { kind: 'unknown', title: 'Something went wrong', message: null, retryable: true };
}
