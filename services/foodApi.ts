import { apiRequest } from '../lib/apiClient';
import type { OrderResponse } from '../types/api';
import type {
  BranchRecord, CheckoutQuote, FoodComparison, FoodDetails, FoodSearchResponse, FoodSettings, FoodSort,
  FulfilmentFilter, Menu, MenuCategoryRecord, ModifierGroupRecord, RestaurantDetail, RestaurantList, ReviewSummary,
} from '../types/food';
import type { CheckoutRequest } from '../types/api';
import type { BusinessType } from '../types/enums';

export interface FoodFilters {
  q?: string;
  maxPrice?: number | string;
  minRating?: number | string;
  fulfilment?: FulfilmentFilter | '';
  area?: string;
  foodType?: string;
  businessType?: BusinessType;
  sort?: FoodSort | '';
  size?: number;
  /**
   * Distance search. Only sent if the app has the customer's permission to read their location;
   * the server uses it for distances and does not store or return it. (The app currently searches
   * by typed area only — see components/food/useFoodLocation.ts.)
   */
  lat?: number;
  lng?: number;
  maxDistanceKm?: number | string;
}

/** PULA Food — discovery (public) and merchant tools (authenticated). */
export const foodApi = {
  // ---- discovery ----
  search(f: FoodFilters) {
    return apiRequest<FoodSearchResponse>('/market/food/search', { query: { ...f } });
  },
  compareCanonical(canonicalId: string, f: FoodFilters) {
    return apiRequest<FoodComparison>(`/market/food/canonical/${canonicalId}/compare`, { query: { ...f } });
  },
  compareItem(productId: string, f: FoodFilters) {
    return apiRequest<FoodComparison>(`/market/food/items/${productId}/compare`, { query: { ...f } });
  },
  restaurants(f: FoodFilters) {
    return apiRequest<RestaurantList>('/market/restaurants', { query: { ...f } });
  },
  restaurant(id: string) {
    return apiRequest<RestaurantDetail>(`/market/restaurants/${id}`);
  },
  menu(id: string, branchId?: string) {
    return apiRequest<Menu>(`/market/restaurants/${id}/menu`, { query: { branchId } });
  },
  reviewSummary(targetType: 'BUSINESS' | 'PRODUCT', targetId: string) {
    return apiRequest<ReviewSummary>('/reviews/summary', { query: { targetType, targetId } });
  },

  // ---- checkout ----
  /** What checkout would charge (items, extras, delivery fee). Charges nothing. */
  quote(req: CheckoutRequest) {
    return apiRequest<CheckoutQuote>('/orders/checkout/quote', { method: 'POST', body: req });
  },

  // ---- orders ----
  accept(orderId: string) {
    return apiRequest<OrderResponse>(`/orders/${orderId}/accept`, { method: 'POST' });
  },
  reject(orderId: string, reason: string) {
    return apiRequest<OrderResponse>(`/orders/${orderId}/reject`, { method: 'POST', body: { reason } });
  },
  /** Customer cancels where the rules allow (full refund). The server decides whether it's allowed. */
  cancel(orderId: string) {
    return apiRequest<OrderResponse>(`/orders/${orderId}/cancel`, { method: 'POST' });
  },

  // ---- merchant: settings ----
  settings() {
    return apiRequest<FoodSettings>('/market/food/settings');
  },
  updateSettings(body: { temporarilyClosed?: boolean; acceptTimeoutMinutes?: number }) {
    return apiRequest<FoodSettings>('/market/food/settings', { method: 'PATCH', body });
  },

  // ---- merchant: menu ----
  categories() {
    return apiRequest<MenuCategoryRecord[]>('/market/food/categories');
  },
  createCategory(name: string, sortOrder: number) {
    return apiRequest<MenuCategoryRecord>('/market/food/categories', { method: 'POST', body: { name, sortOrder } });
  },
  deleteCategory(id: string) {
    return apiRequest<void>(`/market/food/categories/${id}`, { method: 'DELETE' });
  },
  assignCategory(productId: string, categoryId: string | null) {
    return apiRequest<void>(`/market/food/items/${productId}/category`, { method: 'PUT', body: { categoryId } });
  },
  foodDetails(productId: string) {
    return apiRequest<FoodDetails>(`/market/food/items/${productId}/details`);
  },
  saveFoodDetails(productId: string, body: Record<string, unknown>) {
    return apiRequest<FoodDetails>(`/market/food/items/${productId}/details`, { method: 'PUT', body });
  },
  itemModifierGroups(productId: string) {
    return apiRequest<ModifierGroupRecord[]>(`/market/food/items/${productId}/modifier-groups`);
  },
  attachGroup(productId: string, groupId: string) {
    return apiRequest<void>(`/market/food/items/${productId}/modifier-groups/${groupId}`, { method: 'PUT' });
  },
  detachGroup(productId: string, groupId: string) {
    return apiRequest<void>(`/market/food/items/${productId}/modifier-groups/${groupId}`, { method: 'DELETE' });
  },

  // ---- merchant: extras ----
  modifierGroups() {
    return apiRequest<ModifierGroupRecord[]>('/market/food/modifier-groups');
  },
  createGroup(body: { name: string; minSelect: number; maxSelect: number }) {
    return apiRequest<ModifierGroupRecord>('/market/food/modifier-groups', { method: 'POST', body });
  },
  addModifier(groupId: string, body: { name: string; priceDelta: number }) {
    return apiRequest<unknown>(`/market/food/modifier-groups/${groupId}/modifiers`, { method: 'POST', body });
  },
  updateModifier(id: string, body: { available?: boolean }) {
    return apiRequest<unknown>(`/market/food/modifiers/${id}`, { method: 'PATCH', body });
  },

  // ---- merchant: branches ----
  branches() {
    return apiRequest<BranchRecord[]>('/market/food/branches');
  },
  createBranch(body: Record<string, unknown>) {
    return apiRequest<BranchRecord>('/market/food/branches', { method: 'POST', body });
  },
  updateBranch(id: string, body: Record<string, unknown>) {
    return apiRequest<BranchRecord>(`/market/food/branches/${id}`, { method: 'PATCH', body });
  },
};
