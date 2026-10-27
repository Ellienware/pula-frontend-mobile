import { apiRequest } from '../lib/apiClient';
import type {
  Branch, BranchAvailability, BranchInput, BranchOrder, BranchPermission, BranchReport, BranchRole, BranchStaff, BranchStatus,
  BranchStockItem, DirectoryBranch, MyBranchAssignment, StockMovement,
} from '../types/branch';

const base = (businessId: string) => `/businesses/${encodeURIComponent(businessId)}/branches`;

/** Same contract as the web client. The backend authorises every call; the screens only hide actions a role cannot use. */
export const branchApi = {
  list: (businessId: string) => apiRequest<Branch[]>(base(businessId)),
  get: (businessId: string, id: string) => apiRequest<Branch>(`${base(businessId)}/${encodeURIComponent(id)}`),
  create: (businessId: string, body: BranchInput & { name: string }) => apiRequest<Branch>(base(businessId), { method: 'POST', body }),
  update: (businessId: string, id: string, body: BranchInput) =>
    apiRequest<Branch>(`${base(businessId)}/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  setStatus: (businessId: string, id: string, status: BranchStatus) =>
    apiRequest<Branch>(`${base(businessId)}/${encodeURIComponent(id)}/status`, { method: 'POST', body: { status } }),
  staff: (businessId: string, id: string) => apiRequest<BranchStaff[]>(`${base(businessId)}/${encodeURIComponent(id)}/staff`),
  assign: (businessId: string, id: string, identifier: string, role: BranchRole, permissions?: BranchPermission[]) =>
    apiRequest<BranchStaff>(`${base(businessId)}/${encodeURIComponent(id)}/staff`, { method: 'POST', body: { identifier, role, permissions } }),
  setPermissions: (businessId: string, id: string, userId: string, permissions: BranchPermission[]) =>
    apiRequest<BranchStaff>(`${base(businessId)}/${encodeURIComponent(id)}/staff/${encodeURIComponent(userId)}/permissions`, { method: 'PUT', body: { permissions } }),
  removeStaff: (businessId: string, id: string, userId: string) =>
    apiRequest<void>(`${base(businessId)}/${encodeURIComponent(id)}/staff/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  myAssignments: () => apiRequest<MyBranchAssignment[]>('/me/branch-assignments'),

  // ---- branch stock, orders, report and directory (non-food). The backend authorises every call per branch and per permission.
  stock: (b: string, id: string) => apiRequest<BranchStockItem[]>(`${base(b)}/${encodeURIComponent(id)}/stock`),
  setItem: (b: string, id: string, productId: string, body: { available?: boolean; priceOverride?: number; clearPriceOverride?: boolean }) =>
    apiRequest<BranchStockItem>(`${base(b)}/${encodeURIComponent(id)}/stock/${encodeURIComponent(productId)}`, { method: 'PATCH', body: { clearPriceOverride: false, ...body } }),
  allocate: (b: string, id: string, productId: string, quantity: number) =>
    apiRequest<BranchStockItem>(`${base(b)}/${encodeURIComponent(id)}/stock/allocate`, { method: 'POST', body: { productId, quantity } }),
  returnToCentral: (b: string, id: string, productId: string, quantity: number) =>
    apiRequest<BranchStockItem>(`${base(b)}/${encodeURIComponent(id)}/stock/return`, { method: 'POST', body: { productId, quantity } }),
  transfer: (b: string, fromId: string, toBranchId: string, productId: string, quantity: number) =>
    apiRequest<BranchStockItem>(`${base(b)}/${encodeURIComponent(fromId)}/stock/transfer`, { method: 'POST', body: { toBranchId, productId, quantity } }),
  movements: (b: string, id: string) => apiRequest<StockMovement[]>(`${base(b)}/${encodeURIComponent(id)}/stock/movements`),
  orders: (b: string, id: string) => apiRequest<BranchOrder[]>(`${base(b)}/${encodeURIComponent(id)}/orders`),
  fulfil: (b: string, id: string, orderId: string, status: 'PROCESSING' | 'READY' | 'COMPLETED') =>
    apiRequest<BranchOrder>(`${base(b)}/${encodeURIComponent(id)}/orders/${encodeURIComponent(orderId)}/status`, { method: 'POST', body: { status } }),
  report: (b: string, from: string, to: string) =>
    apiRequest<BranchReport>(`/businesses/${encodeURIComponent(b)}/branch-report`, { query: { from, to } }),
  directory: (b: string) => apiRequest<DirectoryBranch[]>(`/businesses/${encodeURIComponent(b)}/branch-directory`, { skipAuth: true }),
  check: (b: string, items: { productId: string; quantity: number }[]) =>
    apiRequest<BranchAvailability[]>(`/businesses/${encodeURIComponent(b)}/branch-directory/check`, { method: 'POST', body: { items } }),
};
