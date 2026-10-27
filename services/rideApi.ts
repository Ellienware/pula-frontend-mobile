import { apiRequest } from '../lib/apiClient';
import type {
  BookRideRequest,
  CreateReportRequest,
  CreateRideRatingRequest,
  CreateRideRequest,
  CreateTaxiPaymentRequest,
  DriverResponse,
  FulfillPaymentRequestRequest,
  PayTaxiRequest,
  RegisterDriverRequest,
  ReportResponse,
  RideBookingResponse,
  RideRatingResponse,
  RideResponse,
  TaxiPaymentRequestResponse,
  TaxiPaymentResponse,
  TaxiResponse,
} from '../types/api';

export const rideApi = {
  // Driver
  registerDriver(req: RegisterDriverRequest) {
    return apiRequest<DriverResponse>('/momoride/drivers', { method: 'POST', body: req });
  },
  myDriver() {
    return apiRequest<DriverResponse>('/momoride/drivers/me');
  },

  // Taxi lookup — by payment code (typed in) or by QR token (scanned). Only use
  // lookupByQr if QR scanning is genuinely wired to a scanner and produces a
  // token matching what the backend issued (`taxi.qrPayload`) — never fabricate one.
  lookupTaxiByCode(code: string) {
    return apiRequest<TaxiResponse>(`/momoride/taxis/by-code/${encodeURIComponent(code)}`);
  },
  lookupTaxiByQr(token: string) {
    return apiRequest<TaxiResponse>(`/momoride/taxis/by-qr/${encodeURIComponent(token)}`);
  },

  // Taxi payments
  payTaxi(req: PayTaxiRequest) {
    return apiRequest<TaxiPaymentResponse>('/momoride/payments/taxi', { method: 'POST', body: req });
  },

  // Payment requests (a driver/passenger asking to be paid a specific amount)
  createPaymentRequest(req: CreateTaxiPaymentRequest) {
    return apiRequest<TaxiPaymentRequestResponse>('/momoride/payment-requests', { method: 'POST', body: req });
  },
  myPaymentRequests() {
    return apiRequest<TaxiPaymentRequestResponse[]>('/momoride/payment-requests/me');
  },
  fulfillPaymentRequest(id: string, req?: FulfillPaymentRequestRequest) {
    return apiRequest<TaxiPaymentResponse>(`/momoride/payment-requests/${id}/pay`, {
      method: 'POST',
      body: req ?? {},
    });
  },
  cancelPaymentRequest(id: string) {
    return apiRequest<void>(`/momoride/payment-requests/${id}/cancel`, { method: 'POST' });
  },

  // Rides
  createRide(req: CreateRideRequest) {
    return apiRequest<RideResponse>('/momoride/rides', { method: 'POST', body: req });
  },
  searchRides(params?: { origin?: string; destination?: string; date?: string }) {
    return apiRequest<RideResponse[]>('/momoride/rides', { query: params });
  },
  myRides() {
    return apiRequest<RideResponse[]>('/momoride/rides/me');
  },
  completeRide(rideId: string) {
    return apiRequest<RideResponse>(`/momoride/rides/${rideId}/complete`, { method: 'POST' });
  },
  cancelRide(rideId: string) {
    return apiRequest<RideResponse>(`/momoride/rides/${rideId}/cancel`, { method: 'POST' });
  },
  rateDriver(rideId: string, req: CreateRideRatingRequest) {
    return apiRequest<RideRatingResponse>(`/momoride/rides/${rideId}/rate`, { method: 'POST', body: req });
  },

  // Bookings
  bookRide(rideId: string, req?: BookRideRequest) {
    return apiRequest<RideBookingResponse>(`/momoride/rides/${rideId}/book`, { method: 'POST', body: req ?? {} });
  },
  myBookings() {
    return apiRequest<RideBookingResponse[]>('/momoride/bookings/me');
  },
  cancelBooking(id: string) {
    return apiRequest<void>(`/momoride/bookings/${id}/cancel`, { method: 'POST' });
  },

  // Safety reports
  report(req: CreateReportRequest) {
    return apiRequest<ReportResponse>('/momoride/reports', { method: 'POST', body: req });
  },
};
