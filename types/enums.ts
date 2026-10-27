// Mirrors backend/src/main/java/com/momocircle/domain/enums/*.java
// Keep in sync with the backend — these are string enums serialized as-is over JSON.

export type CircleRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'TREASURER' | 'CHAIRPERSON';

export type CircleType = 'SAVINGS_GOAL' | 'ROTATING' | 'EXPENSE_POOL' | 'STOKVEL';

export type GoalStatus = 'ACTIVE' | 'PAUSED' | 'REACHED' | 'CLOSED';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED';

export type PaymentStatus = 'PENDING' | 'PROCESSING' | 'SUCCESSFUL' | 'FAILED' | 'REFUNDED';

export type PaymentRequestStatus = 'OPEN' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_PROCESSING'
  | 'PAID'
  | 'PROCESSING'
  | 'READY'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'REFUNDED';

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'OUT_OF_STOCK' | 'ARCHIVED';

export type RecurringFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

export type RecurringStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED' | 'COMPLETED';

export type RecurringDueStatus = 'PENDING' | 'PAID' | 'MISSED';

export type SplitType = 'EQUAL' | 'CUSTOM' | 'PERCENTAGE' | 'ITEM_BASED';

export type ReviewTargetType = 'BUSINESS' | 'PRODUCT';

export type NotificationType =
  | 'PAYMENT_REQUEST'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'CONTRIBUTION_REMINDER'
  | 'GOAL_COMPLETED'
  | 'CIRCLE_INVITATION'
  | 'ORDER_RECEIVED'
  | 'ORDER_PAID'
  | 'ORDER_PROCESSING'
  | 'ORDER_COMPLETED'
  | 'REFUND'
  | 'SYSTEM'
  | 'STOKVEL_APPROVAL_REQUESTED'
  | 'STOKVEL_APPROVAL_COMPLETED'
  | 'STOKVEL_CONTRIBUTION_DUE'
  | 'STOKVEL_CONTRIBUTION_MISSED'
  | 'STOKVEL_PAYOUT_UPCOMING'
  | 'SERVICE_REQUEST_RECEIVED'
  | 'SERVICE_QUOTE_UPDATE'
  | 'SERVICE_BOOKING_UPDATE'
  | 'EXPENSE_REQUEST'
  | 'EXPENSE_UPDATE';

export type ActivityType =
  | 'CIRCLE_CREATED'
  | 'MEMBER_JOINED'
  | 'MEMBER_INVITED'
  | 'INVITATION_ACCEPTED'
  | 'INVITATION_DECLINED'
  | 'CONTRIBUTION_MADE'
  | 'PAYMENT_REQUEST_CREATED'
  | 'PAYMENT_REQUEST_REMINDED'
  | 'PAYMENT_REQUEST_CANCELLED'
  | 'PAYMENT_REQUEST_EXPIRED'
  | 'MEMBER_REMOVED'
  | 'MEMBER_LEFT'
  | 'MEMBER_ROLE_CHANGED'
  | 'GOAL_CREATED'
  | string; // backend enum has more values than were visible in the truncated read; treat as open string union defensively

export type AssistantActionType =
  | 'CREATE_CIRCLE'
  | 'CONTRIBUTE'
  | 'CREATE_PAYMENT_REQUEST'
  | 'ADD_MEMBER'
  | 'CREATE_GOAL'
  | 'CREATE_EXPENSE'
  | 'CREATE_RECURRING_CONTRIBUTION'
  | 'SEARCH_MARKET'
  | 'ADD_TO_CART'
  | 'SEARCH_FOOD'
  | 'SEARCH_RESTAURANTS'
  | 'COMPARE_FOOD'
  | 'VIEW_MENU'
  | 'ADD_FOOD_TO_CART'
  | 'CREATE_BUSINESS'
  | 'CREATE_PRODUCT'
  | 'PAY_TAXI'
  | 'REQUEST_TAXI_PAYMENT'
  | 'CREATE_RIDE'
  | 'JOIN_RIDE'
  | 'FIND_RIDE'
  | 'VIEW_TAXI'
  | 'CREATE_BUDGET'
  | 'CHECK_AFFORDABILITY'
  | 'PLAN_IRREGULAR_INCOME'
  | 'CHECK_SCAM'
  | 'EXPLAIN_CREDIT'
  | 'COMPARE_PRODUCTS'
  | 'COMPARE_BASKET'
  | 'ANALYZE_SPENDING'
  | 'PLAN_STOCK'
  | 'VIEW_CASH_FLOW'
  | 'VIEW_FUNDING_READINESS'
  | 'NONE';

// ---- Money Confidence (mirrors domain/enums/IncomeType.java, AffordabilityResult.java, ScamRiskLevel.java) ----

export type IncomeType = 'FIXED_INCOME' | 'VARIABLE_INCOME' | 'IRREGULAR_INCOME';

export type AffordabilityResult = 'AFFORDABLE' | 'CAUTION' | 'NOT_RECOMMENDED' | 'INSUFFICIENT_INFORMATION';

export type ScamRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

// ---- MoMoMarket seller typing / price comparison (mirrors domain/enums/BusinessType.java, FulfilmentOption.java, MatchClassification.java) ----

export type BusinessType =
  | 'FORMAL_RETAILER'
  | 'LOCAL_BUSINESS'
  | 'INFORMAL_TRADER'
  | 'SERVICE_PROVIDER'
  | 'WHOLESALER_SUPPLIER'
  | 'OTHER_SMALL_BUSINESS'
  // PULA Food — prepared-food sellers (unlock menus, branches and the kitchen queue)
  | 'RESTAURANT'
  | 'CAFE'
  | 'FAST_FOOD'
  | 'FOOD_VENDOR'
  | 'HOME_KITCHEN'
  | 'SPAZA'
  | 'BAKERY'
  | 'CATERING';

/** Mirrors BusinessType.isFood() on the backend. */
export const FOOD_BUSINESS_TYPES: BusinessType[] = ['RESTAURANT', 'CAFE', 'FAST_FOOD', 'FOOD_VENDOR', 'HOME_KITCHEN', 'SPAZA', 'BAKERY', 'CATERING'];
export function isFoodBusinessType(t: BusinessType | null | undefined): boolean {
  return !!t && FOOD_BUSINESS_TYPES.includes(t);
}

// ---- PULA Business Setup / registration readiness (mirrors domain/enums/BusinessRegistrationStatus.java) ----
// Self-declared only — never verified against CIPC or any government registry.
export type BusinessRegistrationStatus = 'NOT_REGISTERED' | 'REGISTRATION_IN_PROGRESS' | 'FORMALLY_REGISTERED';

// ---- Supporting documents (mirrors domain/enums/BusinessDocumentType.java) ----
export type BusinessDocumentType =
  | 'ID_DOCUMENT'
  | 'PROOF_OF_ADDRESS'
  | 'CIPC_REGISTRATION_CERTIFICATE'
  | 'TAX_CLEARANCE_CERTIFICATE'
  | 'BANK_CONFIRMATION_LETTER'
  | 'OTHER';

export type FulfilmentOption = 'CUSTOMER_PICKUP' | 'SELLER_DELIVERY' | 'MOMORIDE_DELIVERY' | 'SUPPORTED_PARTNER_DELIVERY';

// ---- PULA Business capabilities (mirrors domain/enums/BusinessCapability.java) ----
// What a business is allowed to transact — independent of businessType (what kind
// of business) and fulfilmentOptions (how it delivers). A business may hold more
// than one at once, e.g. a spaza is both CAN_SELL_TO_CONSUMERS and CAN_BUY_STOCK.
export type BusinessCapability =
  | 'CAN_SELL_TO_CONSUMERS'
  | 'CAN_BUY_STOCK'
  | 'CAN_SUPPLY_BUSINESSES'
  | 'CAN_MANAGE_DELIVERY_FLEET'
  | 'CAN_PROVIDE_SERVICES';

export type MatchClassification = 'EXACT_MATCH' | 'SIMILAR_ALTERNATIVE' | 'UNIQUE_PRODUCT';

// ---- MoMoRide delivery integration (mirrors domain/enums/DeliveryStatus.java) ----

export type DeliveryStatus = 'REQUESTED' | 'ACCEPTED' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED';
