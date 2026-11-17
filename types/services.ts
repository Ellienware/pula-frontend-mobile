// Mirrors ServiceDtos on the backend. The backend is authoritative for every price, total and status.
export type ServicePricingModel = 'FIXED' | 'HOURLY' | 'QUOTE_REQUIRED' | 'STARTING_FROM';
export type ServiceMaterials = 'NONE' | 'CUSTOMER' | 'PROVIDER' | 'MIXED';
export type ServiceRequestStatus =
  | 'DRAFT' | 'SUBMITTED' | 'QUOTED' | 'BOOKED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'DECLINED' | 'EXPIRED';
export type ServiceQuoteStatus = 'SUBMITTED' | 'CLARIFICATION_REQUESTED' | 'ACCEPTED' | 'REJECTED' | 'SUPERSEDED' | 'EXPIRED';
export type ServiceBookingStatus = 'BOOKED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export const PRICING_LABELS: Record<ServicePricingModel, string> = {
  FIXED: 'Fixed price', HOURLY: 'Per hour', QUOTE_REQUIRED: 'Quote required', STARTING_FROM: 'Starting from',
};
export const MATERIALS_LABELS: Record<ServiceMaterials, string> = {
  NONE: 'No materials', CUSTOMER: 'Customer supplies', PROVIDER: 'Provider supplies', MIXED: 'Either / mixed',
};

export interface ServiceCategory { id: string; parentId: string | null; name: string; slug: string; active: boolean }
export interface ServiceListing {
  id: string; businessId: string; businessName: string; categoryId: string; categoryName: string; name: string;
  description: string | null; pricingModel: ServicePricingModel; price: number | null; currency: string;
  materialsResponsibility: ServiceMaterials; status: string; serviceAreas: string[]; ratingAverage: number;
  ratingCount: number; providerVerification: string; acceptingRequests: boolean; imageUrls: string[];
}
export interface ServiceQuote {
  id: string; requestId: string; versionNo: number; status: ServiceQuoteStatus; labourAmount: number;
  materialsAmount: number; deliveryAmount: number; otherAmount: number; total: number; currency: string; validUntil: string;
  customerMessage: string | null;
}
export interface ServiceRequest {
  id: string; listingName: string; businessName: string; customerName: string; status: ServiceRequestStatus;
  description: string; location: string; preferredDate: string | null; materialsResponsibility: ServiceMaterials;
  pricingModel: ServicePricingModel; listingPrice: number | null; currency: string; quotes: ServiceQuote[]; bookingId: string | null;
}
export interface ServiceBooking {
  id: string; requestId: string; listingName: string; businessName: string; customerName: string;
  status: ServiceBookingStatus; total: number; currency: string; scheduledDate: string | null;
  paymentStatus: 'UNPAID' | 'PROCESSING' | 'PAID' | 'FAILED'; canReview: boolean; reviewed: boolean;
}
export interface ServicePaymentSession { bookingId: string; paymentReference: string; checkoutUrl: string | null; amount: number; currency: string }
export interface ServiceInsights { summary: string; points: string[]; notice: string }
export interface ServicePage<T> { content: T[]; totalElements: number }
