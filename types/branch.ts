/** Mirrors the backend BranchView/StaffView. Everything is as submitted by the business; PULA does not verify it. */
export type BranchStatus = 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
export type BranchRole = 'MANAGER' | 'STAFF';
export type BranchRelation = 'OWNER' | 'MANAGER' | 'STAFF';
export type BranchPermission = 'MANAGE_STOCK' | 'MANAGE_PRICES' | 'VIEW_ORDERS' | 'FULFIL_ORDERS' | 'VIEW_REPORTS';
export type OperatingModel = 'OWNED' | 'FRANCHISED';
export const BRANCH_PERMISSION_LABELS: Record<BranchPermission, string> = {
  MANAGE_STOCK: 'Move stock between branches and see stock history',
  MANAGE_PRICES: 'Set which products are sold here and branch prices',
  VIEW_ORDERS: "See this branch's orders",
  FULFIL_ORDERS: 'Mark orders processing, ready or completed',
  VIEW_REPORTS: "See this branch's sales report",
};
export const ALL_BRANCH_PERMISSIONS = Object.keys(BRANCH_PERMISSION_LABELS) as BranchPermission[];

export interface Branch {
  id: string; businessId: string; businessName: string; name: string; branchCode: string | null;
  address: string | null; suburb: string | null; city: string | null; province: string | null; postalCode: string | null;
  latitude: number | null; longitude: number | null; phone: string | null; email: string | null;
  operatingHours: string[]; fulfilmentOptions: string[]; status: BranchStatus; temporarilyClosed: boolean;
  verificationStatus: string; yourRole: BranchRelation; yourPermissions: BranchPermission[];
  brandName: string | null; operatingModel: OperatingModel; operatorName: string | null; createdAt: string; updatedAt: string;
}
export interface BranchStaff { userId: string; fullName: string; email: string | null; phone: string | null; role: BranchRole; permissions: BranchPermission[]; assignedAt: string }
export interface MyBranchAssignment { branchId: string; branchName: string; businessId: string; businessName: string; role: BranchRole; status: BranchStatus }
export interface BranchInput {
  name?: string; branchCode?: string; address?: string; suburb?: string; city?: string; province?: string; postalCode?: string;
  latitude?: number | null; longitude?: number | null; phone?: string; email?: string; operatingHours?: string[];
  brandName?: string; operatingModel?: OperatingModel; operatorName?: string;
}
export const BRANCH_STATUS_LABELS: Record<BranchStatus, string> = { ACTIVE: 'Active', SUSPENDED: 'Suspended', CLOSED: 'Closed' };

export interface BranchStockItem {
  productId: string; productName: string; currency: string; catalogPrice: number; available: boolean;
  priceOverride: number | null; effectivePrice: number; quantity: number; centralStock: number | null;
}
export interface StockMovement {
  id: string; type: 'ALLOCATE' | 'RETURN_TO_CENTRAL' | 'TRANSFER' | 'SALE_RESERVE' | 'SALE_RELEASE'; productId: string;
  fromBranchId: string | null; toBranchId: string | null; quantity: number; orderId: string | null; note: string | null; createdAt: string;
}
export interface BranchOrder { id: string; status: string; total: number; currency: string; itemCount: number; buyerName: string | null; items: string[]; createdAt: string }
export interface BranchReportLine { branchId: string | null; branchName: string; orders: number; units: number; gross: number; refunded: number; net: number }
export interface BranchReport {
  from: string; to: string; notice: string;
  report: { branches: BranchReportLine[]; orders: number; units: number; gross: number; refunded: number; net: number };
}
export interface DirectoryBranch {
  id: string; name: string; branchCode: string | null; address: string | null; suburb: string | null; city: string | null; province: string | null;
  postalCode: string | null; phone: string | null; email: string | null; operatingHours: string[]; temporarilyClosed: boolean;
  brandName: string | null; operatingModel: OperatingModel; operatorName: string | null;
}
export interface BranchAvailability {
  branchId: string; branchName: string; city: string | null; suburb: string | null; canFulfil: boolean;
  total: number | null; currency: string | null; problems: string[];
}
