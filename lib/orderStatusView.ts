import { orderStatusLabel, paymentStatusLabel, refundStatusLabel, type StatusLabel } from './statusLabels.ts';

/**
 * The backend gives one OrderStatus that blends payment, order progress and refund state. Showing it raw makes
 * "PAID" look like finished settlement. This splits it into the separate things a person actually needs to know, using the
 * shared wording (simulated money is always labelled demo). It only RE-DESCRIBES the one status the server sent: it never
 * invents a payment that the status does not imply, and says nothing about payment when the status cannot tell us.
 * Pure module.
 */
export interface OrderStatusBreakdown {
  /** What happened to the payment, or null when this status says nothing reliable about it (e.g. CANCELLED). */
  payment: StatusLabel | null;
  /** Where the order itself is with the seller. */
  order: StatusLabel;
  /** Only present once a refund has been requested or recorded. */
  refund: StatusLabel | null;
  /** One sentence tying it together, shown under the blocks. */
  summary: string;
}

export function orderStatusBreakdown(status: string): OrderStatusBreakdown {
  switch (status) {
    case 'PENDING_PAYMENT':
      return { payment: paymentStatusLabel('PENDING'), order: orderStatusLabel('PENDING_PAYMENT'), refund: null, summary: 'The seller will not start until payment is recorded.' };
    case 'PAYMENT_PROCESSING':
      return { payment: paymentStatusLabel('PROCESSING'), order: orderStatusLabel('PAYMENT_PROCESSING'), refund: null, summary: 'Payment is being processed. Do not pay again.' };
    case 'PAID':
      return { payment: paymentStatusLabel('SUCCESSFUL'), order: { ...orderStatusLabel('PROCESSING'), label: 'Waiting for the seller', description: 'The seller has not started yet.' }, refund: null, summary: 'A demo payment was recorded. No real money moved, and the seller was not actually paid.' };
    case 'PROCESSING':
      return { payment: paymentStatusLabel('SUCCESSFUL'), order: orderStatusLabel('PROCESSING'), refund: null, summary: 'A demo payment was recorded and the seller is preparing your order.' };
    case 'READY':
      return { payment: paymentStatusLabel('SUCCESSFUL'), order: orderStatusLabel('READY'), refund: null, summary: 'Your order is ready. The payment on record is a demo payment.' };
    case 'COMPLETED':
      return { payment: paymentStatusLabel('SUCCESSFUL'), order: orderStatusLabel('COMPLETED'), refund: null, summary: 'The order is complete. The payment on record is a demo payment, so nothing was settled in a real account.' };
    case 'CANCELLED':
      return { payment: null, order: orderStatusLabel('CANCELLED'), refund: null, summary: 'This order was cancelled. If a refund applies it will appear under Refunds.' };
    case 'REFUND_PENDING':
      return { payment: paymentStatusLabel('SUCCESSFUL'), order: orderStatusLabel('CANCELLED'), refund: refundStatusLabel('PENDING'), summary: 'A refund has been requested. Refunds in PULA are demo records.' };
    case 'REFUNDED':
      return { payment: paymentStatusLabel('SUCCESSFUL'), order: orderStatusLabel('CANCELLED'), refund: refundStatusLabel('REFUNDED'), summary: 'A demo refund was recorded. Nothing was sent to a real account.' };
    default:
      return { payment: null, order: orderStatusLabel(status), refund: null, summary: 'We do not recognise this status yet.' };
  }
}
