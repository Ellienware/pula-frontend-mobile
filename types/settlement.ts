// Mirrors SettlementDtos on the backend. Read-only on mobile: nothing here can change a settlement.
export type SettlementSource = 'RETAIL_ORDER' | 'FOOD_ORDER' | 'STOCK_ORDER' | 'SERVICE_BOOKING';
export type SettlementState = 'NOT_ELIGIBLE' | 'ELIGIBLE' | 'PROCESSING' | 'PAID' | 'FAILED' | 'ON_HOLD' | 'CANCELLED';

export const SETTLEMENT_SOURCE_LABELS: Record<SettlementSource, string> = {
  RETAIL_ORDER: 'Retail', FOOD_ORDER: 'Food', STOCK_ORDER: 'Stock', SERVICE_BOOKING: 'Services',
};

export interface SellerSettlement {
  id: string; sourceType: SettlementSource; sourceId: string; status: SettlementState; currency: string;
  gross: number; refunded: number; commission: number; fixedFee: number; paymentFee: number; adjustments: number;
  net: number; paidAt: string | null; holdReason: string | null; failureReason: string | null; createdAt: string;
}
export interface SellerSettlementSummary {
  businessId: string; paid: number; owed: number; onHold: number;
  bySource: { sourceType: SettlementSource; count: number; gross: number; commission: number; sellerNet: number }[];
}
export interface SettlementExplanation { summary: string; points: string[]; notice: string }
