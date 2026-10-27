import { apiRequest } from '../lib/apiClient';
import type { DeliveryRequestResponse, PageResponse, RequestDeliveryRequest } from '../types/api';

/**
 * Verified against DeliveryController.java. `browseOpen` is driver-only
 * server-side (the backend rejects any authenticated user without a
 * Driver profile — see DeliveryRequestService#browseOpen's own javadoc
 * for why: a delivery's dropoffLocation is a real customer address, not
 * something safe to expose to any logged-in user the way ride search is).
 */
export const deliveryApi = {
  /** Seller-only: request PULA Ride delivery for an order already set to that fulfilment method. */
  request(req: RequestDeliveryRequest) {
    return apiRequest<DeliveryRequestResponse>('/deliveries', { method: 'POST', body: req });
  },
  /** Buyer or seller of the order: check its delivery status, if one has been requested. */
  forOrder(orderId: string) {
    return apiRequest<DeliveryRequestResponse>(`/orders/${orderId}/delivery`);
  },
  /** Driver-only: browse open delivery jobs. */
  browseOpen(params?: { page?: number; size?: number }) {
    return apiRequest<PageResponse<DeliveryRequestResponse>>('/deliveries/open', { query: params });
  },
  /** Driver-only: this driver's own delivery history. */
  mine(params?: { page?: number; size?: number }) {
    return apiRequest<PageResponse<DeliveryRequestResponse>>('/deliveries/mine', { query: params });
  },
  accept(deliveryId: string) {
    return apiRequest<DeliveryRequestResponse>(`/deliveries/${deliveryId}/accept`, { method: 'POST' });
  },
  markPickedUp(deliveryId: string) {
    return apiRequest<DeliveryRequestResponse>(`/deliveries/${deliveryId}/picked-up`, { method: 'POST' });
  },
  markDelivered(deliveryId: string) {
    return apiRequest<DeliveryRequestResponse>(`/deliveries/${deliveryId}/delivered`, { method: 'POST' });
  },
  cancel(deliveryId: string) {
    return apiRequest<DeliveryRequestResponse>(`/deliveries/${deliveryId}/cancel`, { method: 'POST' });
  },
};
