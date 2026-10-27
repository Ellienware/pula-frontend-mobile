import type { ProposedAction } from '../types/api';
import type { AssistantActionType } from '../types/enums';

/**
 * Friendly labels for parameter keys, taken directly from AssistantService's
 * SYSTEM_PROMPT (the schema the model is instructed to produce per intent).
 * Keeping this centralized means the proposal card never has to fall back to
 * showing a raw camelCase JSON key to the person.
 */
const LABELS: Record<string, string> = {
  name: 'Name',
  type: 'Type',
  currency: 'Currency',
  goalAmount: 'Goal amount',
  amount: 'Amount',
  paymentRequestId: 'Payment request',
  goalId: 'Goal',
  amountPerMember: 'Amount per member',
  note: 'Note',
  email: 'Email',
  title: 'Title',
  targetAmount: 'Target amount',
  deadline: 'Deadline',
  description: 'Description',
  frequency: 'Frequency',
  q: 'Search',
  category: 'Category',
  maxPrice: 'Max price',
  quantity: 'Quantity',
  location: 'Location',
  price: 'Price',
  paymentCode: 'Taxi code',
  passengerPhone: 'Passenger phone',
  origin: 'From',
  destination: 'To',
  departureTime: 'Departure',
  availableSeats: 'Seats',
  pricePerPassenger: 'Price per seat',
  rideId: 'Ride',
  label: 'Budget label',
  categories: 'Categories',
  context: 'For',
  incomeType: 'Income type',
  text: 'Message',
  principal: 'Loan amount',
  annualInterestRatePercent: 'Interest rate (%/yr)',
  termMonths: 'Term (months)',
  fees: 'Fees',
  canonicalProductId: 'Product',
  items: 'Items',
  itemName: 'Dish',
  restaurantName: 'From',
};

/** Friendly card titles per intent — falls back to the backend's own summary if not listed. */
const TITLES: Partial<Record<AssistantActionType, string>> = {
  CREATE_CIRCLE: 'Create Circle',
  CONTRIBUTE: 'Contribution',
  CREATE_PAYMENT_REQUEST: 'Request Payment',
  ADD_MEMBER: 'Add Member',
  CREATE_GOAL: 'New Goal',
  CREATE_EXPENSE: 'Log Expense',
  CREATE_RECURRING_CONTRIBUTION: 'Recurring Contribution',
  ADD_TO_CART: 'Add to Cart',
  ADD_FOOD_TO_CART: 'Add Food to Cart',
  CREATE_BUSINESS: 'Create Business',
  CREATE_PRODUCT: 'New Product',
  PAY_TAXI: 'PULA Ride Payment',
  REQUEST_TAXI_PAYMENT: 'Request Fare',
  CREATE_RIDE: 'Offer a Ride',
  JOIN_RIDE: 'Book Ride',
  CREATE_BUDGET: 'Set Up Budget',
  CHECK_AFFORDABILITY: 'Affordability Check',
  PLAN_IRREGULAR_INCOME: 'Update Income Type',
  CHECK_SCAM: 'ScamShield Check',
  EXPLAIN_CREDIT: 'Loan Cost Calculator',
};

/** Keys, in priority order, that represent "the" headline money amount for a card. */
const AMOUNT_KEYS = [
  'amount',
  'amountPerMember',
  'targetAmount',
  'price',
  'pricePerPassenger',
  'goalAmount',
  'maxPrice',
  'principal',
];

export function proposalTitle(action: ProposedAction): string {
  return TITLES[action.intent] ?? action.summary;
}

export interface ProposalLine {
  label: string;
  value: string;
}

/** Every parameter except whichever one was used as the headline amount/currency. */
export function proposalLines(action: ProposedAction): ProposalLine[] {
  const amountKey = headlineAmountKey(action);
  return Object.entries(action.parameters)
    .filter(([key, value]) => key !== amountKey && key !== 'currency' && value !== null && value !== undefined && value !== ''
      && !(action.intent === 'ADD_FOOD_TO_CART' && key === 'productId'))
    .map(([key, value]) => ({ label: LABELS[key] ?? key, value: formatValue(key, value) }));
}

function headlineAmountKey(action: ProposedAction): string | undefined {
  return AMOUNT_KEYS.find((key) => typeof action.parameters[key] === 'number');
}

export interface ProposalAmount {
  amount: number;
  currency: string;
}

/** The single "big number" a proposal card should show prominently, if any. */
export function proposalAmount(action: ProposedAction, fallbackCurrency: string): ProposalAmount | null {
  const key = headlineAmountKey(action);
  if (!key) return null;
  const amount = action.parameters[key];
  if (typeof amount !== 'number') return null;
  const currency = typeof action.parameters.currency === 'string' ? action.parameters.currency : fallbackCurrency;
  return { amount, currency };
}

function formatValue(key: string, value: unknown): string {
  if (key === 'departureTime' && typeof value === 'string') {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    }
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}
