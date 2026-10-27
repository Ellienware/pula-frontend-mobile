import type {
  CircleRole,
  CircleType,
  GoalStatus,
  PaymentStatus,
  PaymentRequestStatus,
  OrderStatus,
  ProductStatus,
  RecurringFrequency,
  RecurringStatus,
  RecurringDueStatus,
  SplitType,
  NotificationType,
  ActivityType,
  AssistantActionType,
  IncomeType,
  AffordabilityResult,
  ScamRiskLevel,
  BusinessType,
  BusinessCapability,
  BusinessRegistrationStatus,
  BusinessDocumentType,
  FulfilmentOption,
  MatchClassification,
  DeliveryStatus,
} from './enums';

// ---- Auth (mirrors AuthDtos.java) ----

export interface RegisterRequest {
  email: string;
  fullName: string;
  phoneNumber: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UserResponse {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  /** Display hint only (shows/hides admin navigation). Every admin endpoint is still enforced by the server. */
  role?: 'USER' | 'ADMIN';
}

export interface AuthResponse {
  token: string;
  user: UserResponse;
}

// ---- Circles (mirrors CircleDtos.java) ----

export interface CreateCircleRequest {
  name: string;
  description?: string;
  type: CircleType;
  currency: string;
  goalAmount?: number;
}

export interface CircleResponse {
  id: string;
  name: string;
  description: string | null;
  type: CircleType;
  currency: string;
  goalAmount: number | null;
  totalContributed: number;
  progressPercent: number | null;
  memberCount: number;
  ownerId: string;
  viewerRole: CircleRole;
}

export interface AddMemberRequest {
  email: string;
  role?: CircleRole;
}

export interface MemberResponse {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  role: CircleRole;
}

// ---- Contributions / payment requests (mirrors ContributionDtos.java) ----

export interface ContributeRequest {
  amount: number;
  paymentRequestId?: string | null;
  goalId?: string | null;
  idempotencyKey?: string;
}

export interface ContributionResponse {
  id: string;
  circleId: string;
  contributorId: string;
  contributorName: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  providerReference: string | null;
  goalId: string | null;
  goalTitle: string | null;
  createdAt: string;
}

export interface CreatePaymentRequestRequest {
  amountPerMember: number;
  note?: string;
  dueDate?: string; // ISO date (yyyy-MM-dd)
}

export interface PaymentRequestResponse {
  id: string;
  circleId: string;
  requestedByName: string;
  amountPerMember: number;
  note: string | null;
  dueDate: string | null;
  status: PaymentRequestStatus;
  createdAt: string;
}

// ---- Goals (mirrors GoalDtos.java) ----

export interface CreateGoalRequest {
  title: string;
  description?: string;
  targetAmount: number;
  deadline?: string;
}

export interface GoalResponse {
  id: string;
  circleId: string;
  title: string;
  description: string | null;
  targetAmount: number;
  raisedAmount: number;
  progressPercent: number | null;
  deadline: string | null;
  status: GoalStatus;
  createdByName: string;
  createdAt: string;
}

// ---- Expenses / split bills (mirrors ExpenseDtos.java; defined in ./splitBill) ----
export type {
  CreateExpenseRequest, ExpenseResponse, ExpenseShareResponse,
} from './splitBill';

// ---- Recurring contributions (mirrors RecurringDtos.java) ----

export interface CreateRecurringRequest {
  title: string;
  amountPerMember: number;
  frequency: RecurringFrequency;
  startDate?: string;
  goalId?: string;
  note?: string;
  generateFirstPeriod?: boolean;
}

export interface RecurringDueResponse {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  status: RecurringDueStatus;
  paidAt: string | null;
}

export interface RecurringPeriodResponse {
  id: string;
  label: string;
  dueDate: string;
  expectedCount: number;
  paidCount: number;
  dues: RecurringDueResponse[];
}

export interface RecurringPlanResponse {
  id: string;
  circleId: string;
  title: string;
  amountPerMember: number;
  currency: string;
  frequency: RecurringFrequency;
  status: RecurringStatus;
  nextDueDate: string | null;
  goalId: string | null;
  goalTitle: string | null;
  note: string | null;
  createdByName: string;
  totalCollected: number;
  periods: RecurringPeriodResponse[];
  createdAt: string;
}

// ---- Activity (mirrors ActivityDtos.java) ----

export interface ActivityResponse {
  id: string;
  circleId: string;
  actorId: string;
  actorName: string;
  type: ActivityType;
  message: string;
  createdAt: string;
}

// ---- Notifications ----

export interface NotificationResponse {
  id: string;
  type: NotificationType;
  message: string;
  referenceId: string | null;
  read: boolean;
  createdAt: string;
}

// ---- Market: businesses / products (mirrors MarketDtos.java) ----

export interface BusinessResponse {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  category: string;
  businessType: BusinessType;
  location: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  operatingHours: string[] | null;
  fulfilmentOptions: FulfilmentOption[];
  capabilities: BusinessCapability[];
  registrationStatus: BusinessRegistrationStatus;
  registrationNumber: string | null;
  active: boolean;
  ratingAverage: number;
  ratingCount: number;
  minimumOrderAmount: number | null;
  deliveryFee: number | null;
  createdAt: string;
}

export interface CreateBusinessRequest {
  name: string;
  description?: string;
  logoUrl?: string;
  category: string;
  businessType?: BusinessType;
  location?: string;
  contactPhone?: string;
  contactEmail?: string;
  operatingHours?: string[];
  fulfilmentOptions?: FulfilmentOption[];
  /** Omit to default to [CAN_SELL_TO_CONSUMERS]. An explicit empty array is rejected. */
  capabilities?: BusinessCapability[];
  /** Omit to default to NOT_REGISTERED. Self-declared only — never verified against CIPC. */
  registrationStatus?: BusinessRegistrationStatus;
  registrationNumber?: string | null;
  minimumOrderAmount?: number | null;
  deliveryFee?: number | null;
}

export interface ProductResponse {
  id: string;
  businessId: string;
  businessName: string;
  name: string;
  description: string | null;
  imageUrls: string[];
  category: string;
  price: number;
  currency: string;
  isService: boolean;
  stock: number;
  status: ProductStatus;
  canonicalProductId: string | null;
  matchClassification: MatchClassification;
  ratingAverage: number;
  ratingCount: number;
  createdAt: string;
}

export interface UpdateBusinessRequest {
  name?: string;
  description?: string;
  logoUrl?: string;
  category?: string;
  businessType?: BusinessType;
  location?: string;
  contactPhone?: string;
  contactEmail?: string;
  operatingHours?: string[];
  fulfilmentOptions?: FulfilmentOption[];
  /** Null/omitted leaves capabilities unchanged; a provided array replaces the whole set. */
  capabilities?: BusinessCapability[];
  /** Null/omitted leaves registration status unchanged. */
  registrationStatus?: BusinessRegistrationStatus;
  /** Null/omitted leaves the registration number unchanged; send "" to clear it. */
  registrationNumber?: string | null;
  active?: boolean;
  minimumOrderAmount?: number | null;
  deliveryFee?: number | null;
}

// ---- PULA Business Profile completeness (mirrors MarketDtos.BusinessProfileCompleteness) ----
// Deliberately NOT a credit score (brief §8) — a plain real-data checklist.
export interface BusinessProfileCompleteness {
  businessName: boolean;
  ownerInformation: boolean;
  location: boolean;
  businessType: boolean;
  hasProducts: boolean;
  registrationDetails: boolean;
  supportingDocuments: boolean;
  completedCount: number;
  totalCount: number;
}

// ---- Business documents (mirrors MarketDtos.BusinessDocumentResponse) ----
// Metadata only — fileUrl points to wherever the owner already hosted the file.
export interface BusinessDocumentResponse {
  id: string;
  businessId: string;
  documentType: BusinessDocumentType;
  fileUrl: string;
  note: string | null;
  createdAt: string;
}

export interface UploadBusinessDocumentRequest {
  documentType: BusinessDocumentType;
  fileUrl: string;
  note?: string | null;
}

export interface CreateProductRequest {
  name: string;
  description?: string;
  imageUrls?: string[];
  category: string;
  price: number;
  currency?: string;
  isService: boolean;
  stock: number;
}

export interface UpdateProductRequest {
  name?: string;
  description?: string;
  imageUrls?: string[];
  category?: string;
  price?: number;
  stock?: number;
  status?: ProductStatus;
}

// ---- Cart / checkout ----

export interface CartModifier {
  modifierId: string;
  name: string;
  priceDelta: number;
}

export interface CartItemResponse {
  id: string;
  product: ProductResponse;
  quantity: number;
  lineTotal: number;
  /** PULA Food: chosen extras/sides. lineTotal already includes them. */
  modifiers?: CartModifier[];
}

export interface CartResponse {
  items: CartItemResponse[];
  total: number;
  currency: string | null;
}

export interface AddCartItemRequest {
  productId: string;
  quantity: number;
  /** PULA Food: extras/sides chosen for a menu item. Validated again by the server. */
  modifierIds?: string[];
}

export interface UpdateCartItemRequest {
  quantity: number;
}

export interface CheckoutRequest {
  businessId: string;
  /** PULA Food: required when the restaurant has branches. */
  branchId?: string | null;
  /** PULA Food: the customer's choice (collection / delivery), required for food orders. */
  fulfilmentMethod?: FulfilmentOption;
  deliveryAddress?: string | null;
  customerNote?: string | null;
  /** The total the customer reviewed; the server refuses if it has since changed. */
  expectedTotal?: number | null;
  /** Save-to-Buy: an APPROVED request for this buyer. The server validates it; the order only references it. */
  saveToBuyRequestId?: string | null;
}

export interface OrderItemResponse {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  /** PULA Food: price snapshots of the chosen extras. */
  modifiers?: { name: string; priceDelta: number }[];
}

export type OrderKind = 'RETAIL' | 'FOOD';
export type RestaurantDecision = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Awaiting payment',
  PAYMENT_PROCESSING: 'Processing payment',
  PAID: 'Paid',
  PROCESSING: 'Preparing',
  READY: 'Ready',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
};

/** Mirrors the web app's own NEXT_ORDER_STATUSES — kept in sync manually since this isn't generated from OrderStatus.canTransitionTo(). */
export const NEXT_ORDER_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: [],
  PAYMENT_PROCESSING: [],
  PAID: ['PROCESSING', 'REFUND_PENDING'],
  PROCESSING: ['READY', 'REFUND_PENDING'],
  READY: ['COMPLETED', 'REFUND_PENDING'],
  COMPLETED: ['REFUND_PENDING'],
  REFUND_PENDING: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

export interface OrderResponse {
  id: string;
  buyerId: string;
  buyerName: string;
  businessId: string;
  businessName: string;
  items: OrderItemResponse[];
  subtotal: number;
  total: number;
  currency: string;
  status: OrderStatus;
  fulfilmentMethod: FulfilmentOption | null;
  deliveryAddress: string | null;
  createdAt: string;
  // ---- PULA Food (absent / RETAIL on ordinary orders) ----
  kind?: OrderKind;
  branchId?: string | null;
  restaurantDecision?: RestaurantDecision | null;
  rejectionReason?: string | null;
  acceptDeadlineAt?: string | null;
  deliveryFee?: number | null;
  customerNote?: string | null;
}

export interface SetOrderFulfilmentRequest {
  fulfilmentMethod: FulfilmentOption;
  deliveryAddress?: string | null;
}

// ---- MoMoRide (mirrors dto/momoride/MoMoRideDtos.java) ----

export interface RegisterDriverRequest {
  registrationNumber: string;
  makeModel?: string;
  pin: string;
}

export interface TaxiResponse {
  id: string;
  publicTaxiId: string;
  registrationNumber: string;
  paymentCode: string;
  qrPayload: string | null;
  makeModel: string | null;
  status: string;
  driverName: string;
}

export interface DriverResponse {
  id: string;
  userId: string;
  driverName: string;
  status: string;
  hasPin: boolean;
  taxi: TaxiResponse | null;
}

export interface PayTaxiRequest {
  paymentCode: string;
  amount: number;
  currency: string;
  idempotencyKey?: string;
}

export interface TaxiPaymentResponse {
  paymentId: string;
  taxiId: string;
  publicTaxiId: string;
  driverName: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  providerReference: string | null;
}

export interface CreateTaxiPaymentRequest {
  amount: number;
  currency: string;
  passengerPhone?: string;
}

export interface TaxiPaymentRequestResponse {
  id: string;
  taxiId: string;
  publicTaxiId: string;
  driverName: string;
  amount: number;
  currency: string;
  status: string;
  paymentId: string | null;
  expiresAt: string;
}

export interface FulfillPaymentRequestRequest {
  idempotencyKey?: string;
}

export interface CreateRideRequest {
  origin: string;
  destination: string;
  departureTime: string; // ISO local date-time, no offset (LocalDateTime)
  availableSeats: number;
  pricePerPassenger: number;
  currency: string;
}

export interface RideResponse {
  id: string;
  driverId: string;
  driverName: string;
  origin: string;
  destination: string;
  departureTime: string;
  availableSeats: number;
  pricePerPassenger: number;
  currency: string;
  status: string;
}

export interface BookRideRequest {
  idempotencyKey?: string;
}

export interface RideBookingResponse {
  id: string;
  rideId: string;
  passengerName: string;
  status: string;
  paymentId: string | null;
  paymentStatus: string | null;
}

export interface CreateRideRatingRequest {
  rating: number;
  comment?: string;
}

export interface RideRatingResponse {
  id: string;
  rideId: string;
  raterName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface CreateReportRequest {
  targetType: string;
  rideId?: string;
  taxiId?: string;
  paymentId?: string;
  reportedUserId?: string;
  reason: string;
}

export interface ReportResponse {
  id: string;
  targetType: string;
  rideId: string | null;
  taxiId: string | null;
  paymentId: string | null;
  status: string;
  createdAt: string;
}

// ---- Assistant / Ask MoMo (mirrors AssistantDtos.java) ----

export interface AssistantRequest {
  message: string;
  imageDataUrl?: string;
  circleId?: string;
  productId?: string;
}

export interface ProposedAction {
  proposalId: string;
  intent: AssistantActionType;
  summary: string;
  parameters: Record<string, unknown>;
  confidence: number;
  requiresConfirmation: boolean;
}

export interface AssistantResponse {
  reply: string;
  action: ProposedAction | null;
  source: 'ai' | 'heuristic';
}

export interface ExecuteActionRequest {
  proposalId: string;
  currentCircleId?: string;
}

export interface ExecuteActionResponse {
  message: string;
  redirectCircleId: string | null;
}

// ---- Seller dashboard (mirrors SellerDashboardDtos.java) ----

export interface SellerDashboardResponse {
  totalSales: number;
  todaySales: number;
  weekSales: number;
  monthSales: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  topProducts: ProductResponse[];
  currency: string;
  uniqueCustomers: number;
  dailyRevenue: { date: string; amount: number }[];
  deliveryStats: { requested: number; delivered: number; cancelled: number };
}

// ---- Config ----

export interface CurrencyConfigResponse {
  defaultCurrency: string;
  /** Matches backend's ConfigController.CurrencyConfigResponse exactly. */
  supportedCurrencies: string[];
}

// ---- Pagination (Spring Data Page<T> serialization shape) ----

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number; // current page, 0-indexed
  size: number;
  first: boolean;
  last: boolean;
}

// ---- Reviews (mirrors ReviewDtos.java) ----

export interface CreateReviewRequest {
  targetType: 'BUSINESS' | 'PRODUCT';
  targetId: string;
  orderId: string;
  rating: number;
  text?: string;
  // PULA Food: optional 1-5 sub-ratings
  taste?: number | null;
  portionSize?: number | null;
  valueForMoney?: number | null;
  foodQuality?: number | null;
  packaging?: number | null;
  deliveryExperience?: number | null;
}

export interface ReviewResponse {
  id: string;
  authorName: string;
  targetType: 'BUSINESS' | 'PRODUCT';
  targetId: string;
  rating: number;
  text: string | null;
  createdAt: string;
  taste?: number | null;
  portionSize?: number | null;
  valueForMoney?: number | null;
  foodQuality?: number | null;
  packaging?: number | null;
  deliveryExperience?: number | null;
  /** "Verified PULA order" — set by the server. */
  verifiedOrder?: boolean;
  /** Always "PULA": external reviews are never mixed into PULA scores. */
  source?: string;
}

// ---- Money Confidence (mirrors dto/MoneyDtos.java) ----

export interface FinancialProfileResponse {
  id: string;
  userId: string;
  incomeType: IncomeType;
  currency: string;
  createdAt: string;
}

export interface UpdateFinancialProfileRequest {
  incomeType: IncomeType;
  currency?: string;
}

export interface CreateIncomeRecordRequest {
  amount: number;
  currency?: string;
  receivedDate: string; // ISO date, e.g. "2026-09-16"
  source?: string | null;
}

export interface IncomeRecordResponse {
  id: string;
  amount: number;
  currency: string;
  receivedDate: string;
  source: string | null;
  createdAt: string;
}

export interface IncomeBucket {
  periodStart: string;
  periodEnd: string;
  total: number;
  recordCount: number;
  isProjected: boolean;
}

export interface IncomeSummaryResponse {
  currency: string;
  buckets: IncomeBucket[];
  averagePerBucket: number | null;
  minimumObservedPerBucket: number | null;
}

export interface BudgetCategoryRequest {
  name: string;
  allocatedAmount: number;
}

export interface CreateOrUpdateBudgetRequest {
  label: string;
  currency?: string;
  categories: BudgetCategoryRequest[];
}

export interface BudgetCategoryResponse {
  id: string;
  name: string;
  allocatedAmount: number;
}

export interface BudgetResponse {
  id: string;
  label: string;
  currency: string;
  categories: BudgetCategoryResponse[];
  totalAllocated: number;
  createdAt: string;
}

export interface AssessAffordabilityRequest {
  amount: number;
  currency?: string;
  context?: string | null;
  category?: string | null;
}

export interface AffordabilityAssessmentResponse {
  id: string;
  amount: number;
  currency: string;
  context: string | null;
  category: string | null;
  result: AffordabilityResult;
  reasoning: string;
  createdAt: string;
}

// ---- Responsible credit (mirrors CreditEducationService — educational only, MoMoCircle is not a lender) ----

export interface CalculateLoanRequest {
  principal: number;
  currency?: string;
  annualInterestRatePercent: number;
  termMonths: number;
  fees?: number | null;
}

export interface LoanCalculationResponse {
  id: string;
  principal: number;
  currency: string;
  annualInterestRatePercent: number;
  termMonths: number;
  fees: number;
  monthlyPayment: number;
  totalRepayment: number;
  totalInterest: number;
  totalCostPercent: number;
  warnings: string[];
  disclaimer: string;
  createdAt: string;
}

// ---- ScamShield (mirrors dto/ScamShieldDtos.java) ----

export interface AssessScamRequest {
  text: string;
}

/** submittedText is always the backend-redacted version — never the raw text if it contained anything sensitive. */
export interface ScamAssessmentResponse {
  id: string;
  submittedText: string;
  riskLevel: ScamRiskLevel;
  indicators: string[];
  guidance: string;
  createdAt: string;
}

// ---- Canonical products / price comparison (mirrors dto/MarketDtos.java's canonical-product records) ----

export interface CreateCanonicalProductRequest {
  name: string;
  brand?: string | null;
  category: string;
  subcategory?: string | null;
  size?: string | null;
  unit?: string | null;
  barcode?: string | null;
}

export interface CanonicalProductResponse {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  subcategory: string | null;
  size: string | null;
  unit: string | null;
  barcode: string | null;
  createdAt: string;
}

export interface LinkCanonicalProductRequest {
  /** Null clears the link (product reverts to UNIQUE_PRODUCT). */
  canonicalProductId: string | null;
  /** EXACT_MATCH or SIMILAR_ALTERNATIVE. Null (with a non-null canonicalProductId) defaults to EXACT_MATCH. */
  classification?: MatchClassification | null;
}

/** A candidate canonical product a seller might link to, with a transparent similarity score (0-1) — never auto-applied. */
export interface CanonicalProductSuggestionResponse {
  canonicalProduct: CanonicalProductResponse;
  score: number;
}

export interface ProductPriceComparisonEntry {
  productId: string;
  businessId: string;
  businessName: string;
  price: number;
  currency: string;
  available: boolean;
}

export interface ProductPriceComparisonResponse {
  canonicalProductId: string;
  canonicalProductName: string;
  exactMatches: ProductPriceComparisonEntry[];
  /** Never mixed into exactMatches — seller-chosen, never automatic. See ProductService.linkCanonicalProduct's javadoc. */
  similarAlternatives: ProductPriceComparisonEntry[];
}

// ---- Basket comparison (mirrors dto/MarketDtos.java's basket-comparison records) ----

export interface BasketItemRequest {
  canonicalProductId: string;
  quantity: number;
}

export interface CompareBasketRequest {
  items: BasketItemRequest[];
}

export interface StoreBasketTotal {
  businessId: string;
  businessName: string;
  currency: string;
  estimatedSubtotal: number;
  itemsFound: number;
  itemsRequested: number;
  completeBasket: boolean;
  missingCanonicalProductIds: string[];
  deliveryFee: number | null;
  estimatedTotal: number;
  minimumOrderAmount: number | null;
  meetsMinimumOrder: boolean;
}

export interface FewestDeliveriesStop {
  businessId: string;
  businessName: string;
  canonicalProductIdsCoveredHere: string[];
  subtotal: number;
  deliveryFee: number | null;
}

export interface BasketComparisonResponse {
  storeTotals: StoreBasketTotal[];
  /** Null if no single store carries every requested item. */
  cheapestCompleteStore: StoreBasketTotal | null;
  /** Null unless at least two stores carry the complete basket. */
  potentialSavings: number | null;
  currency: string | null;
  /** A combination of stores covering the whole basket in as few stores as possible — a greedy heuristic, not guaranteed optimal. Null if no combination covers everything. */
  fewestDeliveriesPlan: FewestDeliveriesStop[] | null;
  fewestDeliveriesPlanTotal: number | null;
}

// ---- MoMoRide delivery integration (mirrors dto/DeliveryDtos.java) ----

export interface RequestDeliveryRequest {
  orderId: string;
}

export interface DeliveryRequestResponse {
  id: string;
  orderId: string;
  businessName: string;
  driverId: string | null;
  driverName: string | null;
  status: DeliveryStatus;
  pickupLocation: string;
  dropoffLocation: string;
  estimatedFee: number | null;
  currency: string;
  acceptedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

// ---- PULA Market — Stock / B2B procurement (brief §12-15) ----

export interface WholesaleProductResponse {
  id: string;
  supplierBusinessId: string;
  supplierBusinessName: string;
  name: string;
  description: string | null;
  sku: string | null;
  category: string | null;
  packSize: number;
  moq: number;
  pricePerPack: number;
  currency: string;
  availableStock: number;
  active: boolean;
  createdAt: string;
}

export interface StockCartItemResponse {
  id: string;
  wholesaleProductId: string;
  productName: string;
  sku: string | null;
  packSize: number;
  moq: number;
  pricePerPack: number;
  currency: string;
  quantityPacks: number;
  lineTotal: number;
  moqMet: boolean;
  stockSufficient: boolean;
  supplierBusinessId: string;
  supplierBusinessName: string;
}

export interface StockCartResponse {
  items: StockCartItemResponse[];
  subtotal: number;
  currency: string;
  valid: boolean;
  validationMessages: string[];
}

export interface StockOrderItemResponse {
  wholesaleProductId: string;
  productName: string;
  sku: string | null;
  packSizeSnapshot: number;
  quantityPacks: number;
  pricePerPackSnapshot: number;
  lineTotal: number;
}

export interface StockOrderResponse {
  id: string;
  buyerBusinessId: string;
  buyerBusinessName: string;
  supplierBusinessId: string;
  supplierBusinessName: string;
  items: StockOrderItemResponse[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  currency: string;
  status: string;
  fulfilmentMethod: string;
  deliveryAddress: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---- PULA Cash Flow (brief §16-17) ----

export interface BusinessIncomeEntry {
  id: string;
  amount: number;
  currency: string;
  receivedDate: string;
  description: string | null;
  category: string | null;
  source: 'PULA_ORDER' | 'MANUAL';
  createdAt: string;
}

export interface BusinessExpenseEntry {
  id: string;
  amount: number;
  currency: string;
  incurredDate: string;
  description: string | null;
  category: string;
  source: string;
  createdAt: string;
}

export interface BusinessCashFlowSummary {
  periodFrom: string;
  periodTo: string;
  currency: string;
  salesIncome: number;
  otherIncome: number;
  totalIncome: number;
  stockSpend: number;
  deliverySpend: number;
  operatingExpenses: number;
  totalExpenses: number;
  netCashMovement: number;
  saleCount: number;
  stockOrderCount: number;
  profileComplete: boolean;
  recentIncome: BusinessIncomeEntry[];
  recentExpenses: BusinessExpenseEntry[];
  // ---- PULA Food (zero for businesses with no food orders) ----
  /** Food item totals (excl. delivery fees). Already inside salesIncome. */
  foodSales?: number;
  /** Delivery fees kept for the restaurant's own riders. Already inside salesIncome. */
  ownDeliveryIncome?: number;
  /** PULA Ride delivery fees paid by customers. NOT restaurant income, NOT in salesIncome. */
  pulaRideDeliveryFees?: number;
  pulaRideDriverEarnings?: number;
  pulaRideFeeIncome?: number;
  /** PULA commission on completed food orders (already deducted in totalExpenses). */
  foodCommission?: number;
  /** Compensation for prepared food PULA could not deliver (already in totalIncome). */
  merchantProtectionIncome?: number;
  /** Customer refunds on your food orders. Information only: not part of the totals. */
  foodRefunds?: number;
  /** Settlements PULA has paid out. Information only: not added to the totals again. */
  foodSettlementsPaid?: number;
  /** Settlements earned but not yet paid out. Information only. */
  foodSettlementsOwed?: number;
}

// ---- PULA Market payments, funding readiness, payouts, planner (mirror backend DTOs) ----
export interface StockPaymentSession {
  orderId: string; reference: string; checkoutUrl: string | null;
  mode: 'PAYSTACK' | 'SANDBOX_MOCK' | 'WALLET_SIMULATED'; sandbox: boolean; amount: number; currency: string;
  paymentStatus: string; orderStatus: string;
}
/** Result of a SIMULATED wholesale wallet payment. `paid` is true only when the backend verified the ledger debit. */
export interface StockWalletPaymentResult {
  orderId: string; paymentStatus: string; orderStatus: string; paid: boolean; replayed: boolean;
  ledgerReference: string | null; amount: number; currency: string; simulated: true; notice: string;
}
export interface ReadinessItem { key: string; label: string; met: boolean; detail: string }
export interface FundingReadiness {
  businessId: string; businessName: string; periodFrom: string; periodTo: string;
  items: ReadinessItem[]; metCount: number; totalCount: number;
  missingInformation: string[]; recommendedPreparation: string[]; disclaimer: string;
}
export interface DriverPayoutResponse {
  id: string; deliveryRequestId: string; amount: number; currency: string;
  status: 'PENDING' | 'PROCESSING' | 'SUCCESSFUL' | 'FAILED' | 'REVERSED';
  provider: string; sandbox: boolean; providerReference: string | null;
  failureReason: string | null; createdAt: string;
}
export interface StockPlanLine {
  wholesaleProductId: string; supplierBusinessId: string; supplierName: string;
  productName: string; sku: string | null; packSize: number; quantityPacks: number;
  pricePerPack: number; lineTotal: number;
}
export interface StockPlan {
  budget: number; currency: string; lines: StockPlanLine[];
  suppliers: { supplierBusinessId: string; supplierName: string; subtotal: number; deliveryFee: number; total: number }[];
  estimatedTotal: number; remainingBudget: number; potentialSavings: number; notes: string[];
}

export interface CashFlowTrendPoint {
  periodFrom: string; periodTo: string; totalIncome: number; totalExpenses: number;
  netCashMovement: number; stockSpend: number; deliverySpend: number;
}
export interface JourneyStage { key: string; title: string; description: string; done: boolean; route: string }
export interface BusinessJourney {
  hasBusiness: boolean; businessName: string | null; stages: JourneyStage[];
  doneCount: number; nextStageKey: string; note: string;
}
export interface PoolMember { id: string; driverId: string; driverName: string; phoneNumber: string; active: boolean; status: string }
export interface PoolInvite { id: string; businessId: string; businessName: string }

export interface ConsumerPaymentSession {
  orderId: string; reference: string; checkoutUrl: string | null; mode: string; sandbox: boolean;
  amount: number; currency: string; paymentStatus: string; orderStatus: string;
}

/** What the backend reports after a wallet payment attempt. `paid` is true only when the backend verified the ledger debit. */
export interface WalletPaymentResult {
  orderId: string; paymentStatus: string; orderStatus: string; paid: boolean; replayed: boolean;
  ledgerReference: string | null; amount: number; currency: string; simulated: true; notice: string;
}

export interface CatalogueImportResult { created: number; updated: number; errors: { row: number; message: string }[] }
