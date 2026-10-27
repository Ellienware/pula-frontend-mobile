import { apiRequest } from '../lib/apiClient';
import type { PageResponse } from '../types/api';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  role: 'USER' | 'ADMIN';
  active: boolean;
  createdAt: string;
}

/** Every call is authorised by the server: a non-admin gets 403 whatever the app shows. */
export const adminApi = {
  users: (page = 0, size = 20) => apiRequest<PageResponse<AdminUser>>('/admin/users', { query: { page, size } }),
  suspend: (userId: string) => apiRequest<void>(`/admin/users/${encodeURIComponent(userId)}/suspend`, { method: 'POST' }),
  reactivate: (userId: string) => apiRequest<void>(`/admin/users/${encodeURIComponent(userId)}/reactivate`, { method: 'POST' }),
};
