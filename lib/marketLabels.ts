import type {
  BusinessType,
  BusinessRegistrationStatus,
  BusinessDocumentType,
  DeliveryStatus,
  FulfilmentOption,
} from '../types/enums';

/**
 * Respectful, non-stigmatizing consumer-facing labels — mirrors the web
 * frontend's BUSINESS_TYPE_LABELS. INFORMAL_TRADER deliberately displays
 * the same as LOCAL_BUSINESS ("Local Business"), per the ecosystem
 * brief's own instruction not to make "informal" a negative UI label.
 */
export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  FORMAL_RETAILER: 'Retailer',
  LOCAL_BUSINESS: 'Local Business',
  INFORMAL_TRADER: 'Local Business',
  SERVICE_PROVIDER: 'Service Provider',
  WHOLESALER_SUPPLIER: 'Wholesaler / Supplier',
  OTHER_SMALL_BUSINESS: 'Other Small Business',
  RESTAURANT: 'Restaurant',
  CAFE: 'Café',
  FAST_FOOD: 'Fast Food',
  FOOD_VENDOR: 'Food Vendor',
  HOME_KITCHEN: 'Home Kitchen',
  SPAZA: 'Spaza (prepared food)',
  BAKERY: 'Bakery',
  CATERING: 'Catering',
};

/** Self-declared only — PULA never verifies this against CIPC (brief §7). */
export const BUSINESS_REGISTRATION_STATUS_LABELS: Record<BusinessRegistrationStatus, string> = {
  NOT_REGISTERED: 'Not registered yet',
  REGISTRATION_IN_PROGRESS: 'Registration in progress',
  FORMALLY_REGISTERED: 'Formally registered',
};

export const BUSINESS_DOCUMENT_TYPE_LABELS: Record<BusinessDocumentType, string> = {
  ID_DOCUMENT: 'ID document',
  PROOF_OF_ADDRESS: 'Proof of address',
  CIPC_REGISTRATION_CERTIFICATE: 'CIPC registration certificate',
  TAX_CLEARANCE_CERTIFICATE: 'Tax clearance certificate',
  BANK_CONFIRMATION_LETTER: 'Bank confirmation letter',
  OTHER: 'Other document',
};

export const FULFILMENT_OPTION_LABELS: Record<FulfilmentOption, string> = {
  CUSTOMER_PICKUP: 'Customer pickup',
  SELLER_DELIVERY: 'Seller delivery',
  MOMORIDE_DELIVERY: 'PULA Ride delivery',
  SUPPORTED_PARTNER_DELIVERY: 'Partner delivery',
};

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  REQUESTED: 'Looking for a driver',
  ACCEPTED: 'Driver assigned',
  PICKED_UP: 'On the way',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};
