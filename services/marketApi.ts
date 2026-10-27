import { apiRequest } from '../lib/apiClient';
import type {
  AddCartItemRequest,
  BasketComparisonResponse,
  BusinessDocumentResponse,
  BusinessProfileCompleteness,
  BusinessResponse,
  CanonicalProductResponse,
  CanonicalProductSuggestionResponse,
  CartResponse,
  CheckoutRequest,
  CompareBasketRequest,
  CreateBusinessRequest,
  CreateCanonicalProductRequest,
  CreateProductRequest,
  CreateReviewRequest,
  LinkCanonicalProductRequest,
  OrderResponse,
  PageResponse,
  ProductPriceComparisonResponse,
  ProductResponse,
  ReviewResponse,
  SellerDashboardResponse,
  SetOrderFulfilmentRequest,
  StockCartResponse,
  StockOrderResponse,
  ConsumerPaymentSession,
  WalletPaymentResult,
  CatalogueImportResult,
  StockPaymentSession,
  StockWalletPaymentResult,
  StockPlan,
  UpdateBusinessRequest,
  UpdateCartItemRequest,
  UpdateProductRequest,
  UploadBusinessDocumentRequest,
  WholesaleProductResponse,
} from '../types/api';

/**
 * Verified against BusinessController / ProductController / CartController /
 * OrderController / ReviewController / SellerDashboardController. Business and
 * product browsing return a Spring Data Page<T> — always read `.content`.
 */
export const marketApi = {
  // Businesses
  businesses(params?: { category?: string; capability?: string; page?: number; size?: number }) {
    return apiRequest<PageResponse<BusinessResponse>>('/businesses', { query: params });
  },
  business(businessId: string) {
    return apiRequest<BusinessResponse>(`/businesses/${businessId}`);
  },
  myBusiness() {
    return apiRequest<BusinessResponse>('/businesses/me');
  },
  createBusiness(req: CreateBusinessRequest) {
    return apiRequest<BusinessResponse>('/businesses', { method: 'POST', body: req });
  },
  updateMyBusiness(req: UpdateBusinessRequest) {
    return apiRequest<BusinessResponse>('/businesses/me', { method: 'PUT', body: req });
  },
  // Brief §8 — a plain checklist for the caller's own business, never a credit score.
  myBusinessReadiness() {
    return apiRequest<BusinessProfileCompleteness>('/businesses/me/readiness');
  },
  // Brief §7-8 — supporting documents, owner-only (no public businessId-in-path variant).
  myBusinessDocuments() {
    return apiRequest<BusinessDocumentResponse[]>('/businesses/me/documents');
  },
  uploadMyBusinessDocument(req: UploadBusinessDocumentRequest) {
    return apiRequest<BusinessDocumentResponse>('/businesses/me/documents', { method: 'POST', body: req });
  },
  deleteMyBusinessDocument(documentId: string) {
    return apiRequest<void>(`/businesses/me/documents/${documentId}`, { method: 'DELETE' });
  },

  // Products — `q` is the free-text search param (not "search"); maxPrice is optional.
  products(params?: { category?: string; q?: string; maxPrice?: number; page?: number; size?: number }) {
    return apiRequest<PageResponse<ProductResponse>>('/products', { query: params });
  },
  /** Phase 5 — consumer-facing browse, scoped to CAN_SELL_TO_CONSUMERS businesses. */
  consumerProducts(params?: { category?: string; q?: string; maxPrice?: number; page?: number; size?: number }) {
    return apiRequest<PageResponse<ProductResponse>>('/market/products', { query: params });
  },
  /** Phase 5 — popular categories from consumer sellers, for the category-pill row. */
  popularCategories(limit = 12) {
    return apiRequest<string[]>(`/market/categories?limit=${limit}`);
  },
  product(productId: string) {
    return apiRequest<ProductResponse>(`/products/${productId}`);
  },
  businessProducts(businessId: string, params?: { page?: number; size?: number }) {
    return apiRequest<PageResponse<ProductResponse>>(`/businesses/${businessId}/products`, { query: params });
  },
  createProduct(req: CreateProductRequest) {
    return apiRequest<ProductResponse>('/products', { method: 'POST', body: req });
  },
  updateProduct(productId: string, req: UpdateProductRequest) {
    return apiRequest<ProductResponse>(`/products/${productId}`, { method: 'PUT', body: req });
  },
  deleteProduct(productId: string) {
    return apiRequest<void>(`/products/${productId}`, { method: 'DELETE' });
  },

  // Cart
  cart() {
    return apiRequest<CartResponse>('/cart');
  },
  addToCart(req: AddCartItemRequest) {
    return apiRequest<CartResponse>('/cart/items', { method: 'POST', body: req });
  },
  updateCartItem(cartItemId: string, req: UpdateCartItemRequest) {
    return apiRequest<CartResponse>(`/cart/items/${cartItemId}`, { method: 'PUT', body: req });
  },
  removeCartItem(cartItemId: string) {
    return apiRequest<CartResponse>(`/cart/items/${cartItemId}`, { method: 'DELETE' });
  },

  // Orders. Checkout is scoped to one business at a time (a multi-seller cart
  // yields one order per business) — see CheckoutRequest. The backend accepts
  // an Idempotency-Key header specifically so a dropped connection during
  // checkout can be safely retried with the same key instead of risking a
  // duplicate order; callers should generate one key per checkout attempt
  // sequence (not a fresh one on every retry).
  // Server-selected consumer checkout: 'paystack' (hosted) or 'legacy' (original).
  marketPaymentsConfig() {
    return apiRequest<{ consumerCheckout: string; walletCheckout?: boolean }>('/config/market-payments');
  },
  /** Whether the server offers payment from the SIMULATED demo wallet. A failure means "not offered". */
  async walletCheckoutEnabled(): Promise<boolean> {
    try {
      return (await apiRequest<{ walletCheckout?: boolean }>('/config/market-payments')).walletCheckout === true;
    } catch {
      return false;
    }
  },
  /** Creates the order for demo-wallet payment. The server prices it and charges nothing; the amount is confirmed next. */
  checkoutWallet(req: CheckoutRequest, idempotencyKey?: string) {
    return apiRequest<ConsumerPaymentSession>('/orders/checkout/wallet', { method: 'POST', body: req, idempotencyKey });
  },
  /** Debits the demo wallet for the amount the buyer confirmed. The server compares it with the stored total. */
  payOrderWithWallet(orderId: string, expectedAmount: number) {
    return apiRequest<WalletPaymentResult>(`/orders/${encodeURIComponent(orderId)}/pay/wallet`, {
      method: 'POST', body: { confirm: true, expectedAmount },
    });
  },
  checkoutPaystack(req: CheckoutRequest, idempotencyKey?: string) {
    return apiRequest<ConsumerPaymentSession>('/orders/checkout/paystack', { method: 'POST', body: req, idempotencyKey });
  },
  consumerPaymentSession(orderId: string) {
    return apiRequest<ConsumerPaymentSession>(`/orders/${orderId}/payment-session`);
  },
  refreshConsumerPayment(orderId: string) {
    return apiRequest<ConsumerPaymentSession>(`/orders/${orderId}/payment/refresh`, { method: 'POST' });
  },
  checkout(req: CheckoutRequest, idempotencyKey?: string) {
    return apiRequest<OrderResponse>('/orders/checkout', { method: 'POST', body: req, idempotencyKey });
  },
  order(orderId: string) {
    return apiRequest<OrderResponse>(`/orders/${orderId}`);
  },
  myOrders(params?: { page?: number; size?: number }) {
    return apiRequest<PageResponse<OrderResponse>>('/orders/mine', { query: params });
  },
  sellingOrders(params?: { page?: number; size?: number }) {
    return apiRequest<PageResponse<OrderResponse>>('/orders/selling', { query: params });
  },
  updateOrderStatus(orderId: string, status: string) {
    return apiRequest<OrderResponse>(`/orders/${orderId}/status`, { method: 'PATCH', body: { status } });
  },
  setOrderFulfilment(orderId: string, req: SetOrderFulfilmentRequest) {
    return apiRequest<OrderResponse>(`/orders/${orderId}/fulfilment`, { method: 'PATCH', body: req });
  },

  // Canonical products / price comparison — see PriceComparisonService.java's javadoc for
  // why matching is explicit seller-linking, never automatic fuzzy matching.
  searchCanonicalProducts(params?: { q?: string; page?: number; size?: number }) {
    return apiRequest<PageResponse<CanonicalProductResponse>>('/canonical-products', { query: params });
  },
  canonicalProduct(id: string) {
    return apiRequest<CanonicalProductResponse>(`/canonical-products/${id}`);
  },
  createCanonicalProduct(req: CreateCanonicalProductRequest) {
    return apiRequest<CanonicalProductResponse>('/canonical-products', { method: 'POST', body: req });
  },
  priceComparison(canonicalProductId: string) {
    return apiRequest<ProductPriceComparisonResponse>(`/canonical-products/${canonicalProductId}/comparison`);
  },
  linkCanonicalProduct(productId: string, req: LinkCanonicalProductRequest) {
    return apiRequest<ProductResponse>(`/products/${productId}/canonical-link`, { method: 'PUT', body: req });
  },
  /** Read-only discovery aid — never auto-applied, the seller still picks EXACT_MATCH/SIMILAR_ALTERNATIVE explicitly. */
  suggestCanonicalProducts(productId: string) {
    return apiRequest<CanonicalProductSuggestionResponse[]>(`/products/${productId}/canonical-suggestions`);
  },

  // Basket comparison — a pure, stateless read: nothing is persisted by this call.
  compareBasket(req: CompareBasketRequest) {
    return apiRequest<BasketComparisonResponse>('/baskets/compare', { method: 'POST', body: req });
  },

  // Seller dashboard — summary stats + top products, real shape per
  // SellerDashboardDtos.java.
  sellerDashboard() {
    return apiRequest<SellerDashboardResponse>('/seller/dashboard');
  },

  // Reviews — a review requires the orderId it's attached to (backend enforces
  // "verified purchase" reviews only).
  createReview(req: CreateReviewRequest) {
    return apiRequest<ReviewResponse>('/reviews', { method: 'POST', body: req });
  },
  reviews(params: { targetType: 'BUSINESS' | 'PRODUCT'; targetId: string; page?: number; size?: number }) {
    return apiRequest<PageResponse<ReviewResponse>>('/reviews', { query: params });
  },

  // ---- Phase 6: B2B Stock marketplace (brief §11-15) ----

  // Wholesale product browse (CAN_BUY_STOCK buyers)
  wholesaleProducts(params?: { category?: string; q?: string; page?: number; size?: number }) {
    return apiRequest<PageResponse<WholesaleProductResponse>>('/stock/products', { query: params });
  },
  wholesaleProduct(id: string) {
    return apiRequest<WholesaleProductResponse>(`/stock/products/${id}`);
  },
  supplierProducts(supplierBusinessId: string, params?: { page?: number; size?: number }) {
    return apiRequest<PageResponse<WholesaleProductResponse>>(`/stock/suppliers/${supplierBusinessId}/products`, { query: params });
  },

  // Stock cart
  stockCart() {
    return apiRequest<StockCartResponse>('/stock/cart');
  },
  addToStockCart(wholesaleProductId: string, quantityPacks: number) {
    return apiRequest<StockCartResponse>('/stock/cart/items', {
      method: 'POST', body: { wholesaleProductId, quantityPacks },
    });
  },
  removeFromStockCart(wholesaleProductId: string) {
    return apiRequest<StockCartResponse>(`/stock/cart/items/${wholesaleProductId}`, { method: 'DELETE' });
  },

  // Stock orders (buyer)
  checkoutStock(idempotencyKey: string, fulfilmentMethod: string, deliveryAddress?: string, saveToBuyRequestId?: string) {
    return apiRequest<StockOrderResponse[]>('/stock/orders/checkout', {
      method: 'POST',
      body: { idempotencyKey, fulfilmentMethod, deliveryAddress: deliveryAddress ?? null, saveToBuyRequestId: saveToBuyRequestId ?? null },
    });
  },
  myStockOrders(params?: { page?: number }) {
    return apiRequest<PageResponse<StockOrderResponse>>('/stock/orders/mine', { query: params });
  },

  // Payment: amounts are server-side; the app only starts / re-checks. PULA marks paid after provider verification.
  payStockOrder(orderId: string, acknowledged = false) {
    return apiRequest<StockPaymentSession>(`/stock/orders/mine/${orderId}/pay?acknowledged=${acknowledged}`, { method: 'POST' });
  },
  // SIMULATED business-wallet payment for a wholesale order: start (no charge, server amount) then confirm that amount.
  startStockWalletPayment(orderId: string, acknowledged = false) {
    return apiRequest<StockPaymentSession>(`/stock/orders/mine/${orderId}/pay/wallet/start?acknowledged=${acknowledged}`, { method: 'POST' });
  },
  payStockOrderFromWallet(orderId: string, expectedAmount: number) {
    return apiRequest<StockWalletPaymentResult>(`/stock/orders/mine/${orderId}/pay/wallet`, { method: 'POST', body: { confirm: true, expectedAmount } });
  },
  refreshStockPayment(orderId: string) {
    return apiRequest<StockPaymentSession>(`/stock/orders/mine/${orderId}/payment/refresh`, { method: 'POST' });
  },
  sandboxCompletePayment(reference: string) {
    return apiRequest<StockPaymentSession>(`/payments/sandbox/${encodeURIComponent(reference)}/complete`, { method: 'POST' });
  },
  myWholesaleProducts() {
    return apiRequest<PageResponse<WholesaleProductResponse>>('/stock/products/mine');
  },
  importCatalogueCsv(csv: string) {
    return apiRequest<CatalogueImportResult>('/stock/products/import', { method: 'POST', body: { csv } });
  },
  redispatchStockOrder(orderId: string) {
    return apiRequest<StockOrderResponse>(`/stock/orders/supplier/${orderId}/redispatch`, { method: 'POST' });
  },
  cancelStockOrder(orderId: string) {
    return apiRequest<StockOrderResponse>(`/stock/orders/mine/${orderId}`, { method: 'DELETE' });
  },
  planStock(budget: number, category?: string) {
    return apiRequest<StockPlan>('/stock/planner', { method: 'POST', body: { budget, category: category ?? null } });
  },

  // Stock orders (supplier)
  supplierStockOrders(params?: { status?: string; page?: number }) {
    return apiRequest<PageResponse<StockOrderResponse>>('/stock/orders/supplier', { query: params });
  },
  advanceStockOrder(orderId: string, to: string) {
    return apiRequest<StockOrderResponse>(`/stock/orders/supplier/${orderId}/advance?to=${to}`, { method: 'POST' });
  },

  // Supplier catalogue management (CAN_SUPPLY_BUSINESSES)
  myWholesaleCatalogue(params?: { page?: number }) {
    return apiRequest<PageResponse<WholesaleProductResponse>>('/stock/products/mine', { query: params });
  },
  createWholesaleProduct(req: {
    name: string; description?: string; sku?: string; category?: string;
    packSize: number; moq: number; pricePerPack: number; availableStock: number;
  }) {
    return apiRequest<WholesaleProductResponse>('/stock/products', { method: 'POST', body: req });
  },
  deleteWholesaleProduct(id: string) {
    return apiRequest<void>(`/stock/products/${id}`, { method: 'DELETE' });
  },
};

// ---- Phase 8: PULA Cash Flow API client ----
// Exported separately to avoid making the already-large marketApi object
// even larger — consumed by the CashFlow screen independently.
