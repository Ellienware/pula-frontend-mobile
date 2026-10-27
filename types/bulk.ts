// Mirrors com.momocircle.dto.BulkDtos. The server computes every price, discount and total. The app only displays them and
// sends back the quantity and price the business is ACKNOWLEDGING; it never calculates an authoritative amount.

export type BulkGroupStatus =
  | 'DRAFT' | 'OPEN' | 'TARGET_REACHED' | 'CONFIRMATION' | 'PAYMENT_PENDING' | 'ORDER_PLACED'
  | 'SUPPLIER_CONFIRMED' | 'FULFILMENT' | 'COMPLETED' | 'PARTIALLY_FULFILLED' | 'CANCELLED' | 'FAILED';

export type BulkAllocationStatus =
  | 'JOINED' | 'CONFIRMED' | 'PENDING_RECONFIRMATION' | 'WITHDRAWN' | 'LAPSED'
  | 'ORDERED' | 'PAID' | 'CANCELLED' | 'REFUND_DUE';

export type BulkFulfilmentMethod = 'SELF_COLLECTION' | 'WHOLESALER_DELIVERY' | 'PULA_RIDE_DELIVERY';
export type BulkViewerRole = 'CREATOR' | 'PARTICIPANT' | 'SUPPLIER' | 'BROWSER';

export interface BulkTier { minPacks: number; pricePerPack: number }

export interface BulkQuote {
  packs: number;
  expectedAggregatePacks: number;
  basePricePerPack: number;
  pricePerPack: number;
  discountPerPack: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  nextTier: BulkTier | null;
  packsToNextTier: number;
  meetsMoq: boolean;
  reachesTarget: boolean;
}

export interface BulkGroupSummary {
  id: string;
  procurementReference: string;
  name: string;
  description: string | null;
  status: BulkGroupStatus;
  supplierBusinessName: string;
  creatorBusinessName: string;
  productName: string;
  packSize: number;
  moqPacks: number;
  targetPacks: number;
  aggregatePacks: number;
  participantCount: number;
  basePricePerPack: number;
  currentPricePerPack: number;
  currency: string;
  tiers: BulkTier[];
  deadline: string;
  allowSelfCollection: boolean;
  allowSupplierDelivery: boolean;
  allowPulaRide: boolean;
  collectionNote: string | null;
}

export interface BulkAllocation {
  id: string;
  groupId: string;
  procurementReference: string;
  groupName: string;
  businessName: string;
  status: BulkAllocationStatus;
  requestedPacks: number;
  confirmedPacks: number | null;
  allocatedPacks: number | null;
  shortagePacks: number;
  issuePacks: number;
  agreedMaxPricePerPack: number | null;
  pricePerPack: number | null;
  discountPerPack: number | null;
  subtotal: number | null;
  deliveryFee: number | null;
  total: number | null;
  refundDueAmount: number;
  currency: string;
  fulfilmentMethod: BulkFulfilmentMethod;
  deliveryAddress: string | null;
  stockOrderId: string | null;
  fulfilmentStatus: string | null;
  paymentStatus: string;
  /** True when the payment provider is the sandbox: no real money moves. */
  paymentSimulated: boolean;
  quote: BulkQuote | null;
}

export interface BulkGroupDetail {
  group: BulkGroupSummary;
  viewerRole: BulkViewerRole;
  myAllocation: BulkAllocation | null;
  finalPricePerPack: number | null;
  finalAggregatePacks: number | null;
  supplierConfirmedPacks: number | null;
  supplierReference: string | null;
  cancelReason: string | null;
}

export interface BulkConfirmOutcome {
  confirmed: boolean;
  reason: 'PRICE_CHANGED' | 'QUANTITY_CHANGED' | null;
  allocation: BulkAllocation;
  currentQuote: BulkQuote;
}

export interface BulkEvent { id: string; type: string; message: string | null; createdAt: string }
export interface BulkPage<T> { content: T[]; totalElements: number; totalPages: number; number: number; size: number }

export const BULK_GROUP_LABELS: Record<BulkGroupStatus, string> = {
  DRAFT: 'Draft', OPEN: 'Open for participation', TARGET_REACHED: 'Target reached', CONFIRMATION: 'Confirming quantities & price',
  PAYMENT_PENDING: 'Waiting for payments', ORDER_PLACED: 'Order placed with supplier', SUPPLIER_CONFIRMED: 'Supplier confirmed',
  FULFILMENT: 'Being fulfilled', COMPLETED: 'Completed', PARTIALLY_FULFILLED: 'Completed with shortages/issues',
  CANCELLED: 'Cancelled', FAILED: 'Failed',
};

export const BULK_ALLOCATION_LABELS: Record<BulkAllocationStatus, string> = {
  JOINED: 'Joined (not yet confirmed)', CONFIRMED: 'Confirmed', PENDING_RECONFIRMATION: 'Please confirm again',
  WITHDRAWN: 'Withdrawn', LAPSED: 'Dropped (never confirmed)', ORDERED: 'Awaiting your payment', PAID: 'Paid (demo)',
  CANCELLED: 'Cancelled', REFUND_DUE: 'Refund owed to you',
};
