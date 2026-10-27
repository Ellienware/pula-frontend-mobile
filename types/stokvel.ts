// Mirrors StokvelDtos on the backend. The backend is authoritative for permissions and amounts.
import type { CircleRole } from './enums';

export type StokvelType =
  | 'ROTATIONAL' | 'GOAL_BASED' | 'GROCERY' | 'STOCK'
  | 'BUSINESS_EQUIPMENT' | 'EMERGENCY' | 'COMMUNITY_PROJECT' | 'GENERAL';
export type StokvelFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
export type ApprovalRuleType = 'SINGLE' | 'THRESHOLD' | 'MAJORITY';
export type StokvelRequestType =
  | 'WITHDRAWAL' | 'MARKETPLACE_PURCHASE' | 'STOCK_PURCHASE' | 'EMERGENCY_EXPENSE' | 'COMMUNITY_EXPENSE';
export type StokvelRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED' | 'EXECUTED';
export type StokvelContributionStatus = 'DUE' | 'PARTIAL' | 'PAID' | 'MISSED';

export interface StokvelSettings {
  stokvelType: StokvelType; contributionAmount: number | null; frequency: StokvelFrequency; startDate: string;
  targetDate: string | null; goalId: string | null; approvalRule: ApprovalRuleType; approvalThreshold: number | null;
  membersCanVote: boolean; requestValidityDays: number; rotationLocked: boolean; rotationLockedAt: string | null;
}
export interface StokvelOverview {
  circleId: string; name: string; description: string | null; currency: string; viewerRole: CircleRole;
  settings: StokvelSettings; memberCount: number; currentPeriod: number;
  currentPeriodStart: string; currentPeriodEnd: string;
  trackedContributions: number; trackedCommitted: number; trackedAvailable: number;
  /** PULA does not hold or pool this money. Always display it. */
  fundsNotice: string;
}
export interface StokvelMemberStatus {
  userId: string; fullName: string; periodIndex: number; expected: number; paid: number; status: StokvelContributionStatus;
}
export interface StokvelContributionStatusView {
  currentPeriod: number; periodStart: string; periodEnd: string; expectedPerMember: number | null;
  currentPeriodMembers: StokvelMemberStatus[]; missed: StokvelMemberStatus[];
}
export interface StokvelGoalProgress {
  goalId: string; target: number; current: number; remaining: number; percent: number; targetDate: string | null;
  members: { userId: string; fullName: string; contributed: number }[];
}
export interface StokvelRotation {
  locked: boolean; completedCycles: number; currentCycleNumber: number;
  currentBeneficiaryId: string | null; currentBeneficiaryName: string | null; upcomingBeneficiaryName: string | null;
  currentCycleExpected: number; currentCycleCollected: number;
  order: { position: number; userId: string; fullName: string; paidOut: boolean; paidInCycle: number | null }[];
  history: { cycleNumber: number; beneficiaryName: string; collectedAmount: number; recordedByName: string; paidAt: string }[];
}
export interface StokvelRequest {
  id: string; type: StokvelRequestType; status: StokvelRequestStatus; requesterName: string; buyerId: string | null;
  buyerName: string | null; amount: number; currency: string; purpose: string; requiredApprovals: number;
  approvals: number; rejections: number; expiresAt: string; relatedOrderKind: 'ORDER' | 'STOCK_ORDER' | 'EXTERNAL' | null;
  relatedOrderId: string | null;
}

/** UI hints only; the server re-checks every action. */
export const canCreateStokvelRequest = (r: CircleRole) => ['OWNER', 'ADMIN', 'TREASURER', 'CHAIRPERSON'].includes(r);
export const canVoteOnStokvelRequest = (r: CircleRole, membersCanVote: boolean) =>
  membersCanVote || canCreateStokvelRequest(r);
export const canRecordStokvelPayout = (r: CircleRole) => ['OWNER', 'ADMIN', 'TREASURER'].includes(r);
