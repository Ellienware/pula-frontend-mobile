import { apiRequest } from '../lib/apiClient';
import type {
  ServiceBooking, ServiceCategory, ServiceInsights, ServiceListing, ServicePage, ServicePaymentSession, ServiceQuote, ServiceRequest,
} from '../types/services';

const qs = (o: Record<string, unknown>) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const servicesApi = {
  categories: () => apiRequest<ServiceCategory[]>('/services/categories'),
  search: (f: { q?: string; categoryId?: string; area?: string; verifiedOnly?: boolean }) =>
    apiRequest<ServicePage<ServiceListing>>(`/services/search${qs(f)}`),
  createRequest: (body: {
    listingId: string; description: string; location: string; preferredDate?: string; preferredTime?: string;
    submit: boolean; idempotencyKey: string;
  }) => apiRequest<ServiceRequest>('/services/requests', { method: 'POST', body }),
  myRequests: () => apiRequest<ServiceRequest[]>('/services/requests'),
  cancelRequest: (id: string) => apiRequest<ServiceRequest>(`/services/requests/${id}/cancel`, { method: 'POST', body: {} }),
  acceptQuote: (rid: string, qid: string) =>
    apiRequest<ServiceBooking>(`/services/requests/${rid}/quotes/${qid}/accept`, { method: 'POST', body: {} }),
  rejectQuote: (rid: string, qid: string) =>
    apiRequest<ServiceQuote>(`/services/requests/${rid}/quotes/${qid}/reject`, { method: 'POST', body: {} }),
  clarifyQuote: (rid: string, qid: string, message: string) =>
    apiRequest<ServiceQuote>(`/services/requests/${rid}/quotes/${qid}/clarify`, { method: 'POST', body: { message } }),
  explainQuote: (rid: string, qid: string) => apiRequest<ServiceInsights>(`/services/requests/${rid}/quotes/${qid}/explain`),
  myBookings: () => apiRequest<ServiceBooking[]>('/services/bookings'),
  cancelBooking: (id: string, reason: string) =>
    apiRequest<ServiceBooking>(`/services/bookings/${id}/cancel`, { method: 'POST', body: { reason } }),
  /** No amount is sent: the server charges the booking total. Optional Save-to-Buy reference. */
  pay: (id: string, saveToBuyRequestId?: string) =>
    apiRequest<ServicePaymentSession>(`/services/bookings/${id}/pay`, { method: 'POST', body: { saveToBuyRequestId } }),
  // SIMULATED demo-wallet payment: start (no charge, server amount) then confirm that amount; the backend decides if it was paid.
  walletStart: (id: string, saveToBuyRequestId?: string) =>
    apiRequest<ServicePaymentSession>(`/services/bookings/${id}/pay/wallet/start`, { method: 'POST', body: { saveToBuyRequestId } }),
  walletPay: (id: string, expectedAmount: number) =>
    apiRequest<{ bookingId: string; paymentStatus: string; bookingStatus: string; paid: boolean; replayed: boolean;
      ledgerReference: string | null; amount: number; currency: string; simulated: true; notice: string }>(
      `/services/bookings/${id}/pay/wallet`, { method: 'POST', body: { confirm: true, expectedAmount } }),
  review: (id: string, rating: number, text: string) =>
    apiRequest<unknown>(`/services/bookings/${id}/review`, { method: 'POST', body: { rating, text, rateListing: true } }),

  // provider
  inbox: () => apiRequest<ServiceRequest[]>('/services/provider/requests'),
  decline: (id: string) => apiRequest<ServiceRequest>(`/services/provider/requests/${id}/decline`, { method: 'POST', body: {} }),
  quote: (id: string, body: {
    hours?: number; labourAmount?: number; deliveryAmount?: number; otherAmount?: number; otherDescription?: string; validUntil: string;
  }) => apiRequest<ServiceQuote>(`/services/provider/requests/${id}/quotes`, { method: 'POST', body }),
  providerBookings: () => apiRequest<ServiceBooking[]>('/services/provider/bookings'),
  start: (id: string) => apiRequest<ServiceBooking>(`/services/provider/bookings/${id}/start`, { method: 'POST', body: {} }),
  complete: (id: string) => apiRequest<ServiceBooking>(`/services/provider/bookings/${id}/complete`, { method: 'POST', body: {} }),
};
