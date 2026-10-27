// Split bills and shared expenses (mirrors ExpenseDtos.java). Every settlement is SIMULATED demo-wallet value.
import type { SplitType } from './enums';

export type ShareStatus = 'PENDING' | 'ACCEPTED' | 'DISPUTED' | 'DECLINED' | 'PROCESSING' | 'PAID' | 'REFUNDED' | 'REVERSED' | 'CANCELLED';
export type SettlementMethod = 'LEDGER' | 'SELF' | 'EXTERNAL' | 'LEGACY' | 'NONE';
export type ExpenseStatus = 'ACTIVE' | 'CANCELLED';
export type ExpenseSettlementState = 'OPEN' | 'PARTIALLY_SETTLED' | 'SETTLED' | 'DISPUTED' | 'OVERDUE' | 'CANCELLED';

/** Amounts are sent as exact decimal STRINGS so no floating point is involved. */
export interface ShareInput { userId: string; amount?: string; percentage?: string }
export interface ItemInput { name: string; amount: string; assigneeUserIds: string[] }

export interface CreateExpenseRequest {
  description: string;
  note?: string;
  amount: string;
  splitType: SplitType;
  paidByUserId?: string;
  expenseDate?: string;
  dueDate?: string;
  participants: ShareInput[];
  items?: ItemInput[];
}

export interface ExpenseShareResponse {
  id: string; debtorId: string; debtorName: string; amount: number; settled: boolean; settledAt: string | null;
  /** Exact hundredths. Use this, never `amount`, for any comparison. */
  amountMinor: number; percentage: number | null; status: ShareStatus; settlementMethod: SettlementMethod | null;
  overdue: boolean; mine: boolean; debtorFormerMember: boolean; ledgerReference: string | null; refundReference: string | null;
  responseNote: string | null; respondedAt: string | null;
  canAccept: boolean; canDispute: boolean; canDecline: boolean; canPay: boolean; payBlockedReason: string | null;
  canReopen: boolean; canMarkReceived: boolean; canRetractReceived: boolean; canRefund: boolean; simulated: true;
}

export interface ExpenseItemResponse { id: string; name: string; amount: number; amountMinor: number; assigneeUserIds: string[]; assigneeNames: string[] }

export interface ExpenseResponse {
  id: string; circleId: string; paidById: string; paidByName: string; description: string; amount: number; currency: string;
  splitType: SplitType; settledAmount: number; outstandingAmount: number; shares: ExpenseShareResponse[]; createdAt: string;
  circleName: string; note: string | null; amountMinor: number; createdById: string; createdByName: string;
  expenseDate: string | null; dueDate: string | null; status: ExpenseStatus; revision: number;
  recordedAmount: number; transferredAmount: number; externalSettledAmount: number; refundedAmount: number;
  settlementState: ExpenseSettlementState; overdue: boolean; items: ExpenseItemResponse[];
  canEdit: boolean; canCancel: boolean; cancelBlockedReason: string | null; cancelledAt: string | null; cancelReason: string | null;
  simulated: true; simulatedNotice: string;
}

export interface ExpensePreview {
  amount: number; amountMinor: number; currency: string; splitType: SplitType;
  shares: { userId: string; userName: string; amount: number; amountMinor: number; percentage: number | null }[];
  roundingRule: string; simulated: true; simulatedNotice: string;
}

export interface ExpenseObligation {
  expenseId: string; circleId: string; circleName: string; title: string; role: 'OWE' | 'OWED'; counterpartyName: string;
  share: ExpenseShareResponse; currency: string; dueDate: string | null; expenseStatus: ExpenseStatus; createdAt: string;
}

export interface ExpenseEvent {
  id: string; shareId: string | null; actorName: string; eventType: string; revision: number; details: string | null;
  ledgerReference: string | null; createdAt: string;
}

export interface ExpenseSettlement {
  expense: ExpenseResponse; share: ExpenseShareResponse; transaction: { reference: string } | null; replayed: boolean;
  simulated: true; simulatedNotice: string;
}

export interface ConfirmBody { confirm: true; expectedAmount: string; expectedCurrency: string; note?: string }
