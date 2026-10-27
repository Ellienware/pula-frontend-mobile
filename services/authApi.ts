import { apiRequest } from '../lib/apiClient';
import type { AuthResponse, LoginRequest, RegisterRequest, UserResponse } from '../types/api';

export const authApi = {
  register(req: RegisterRequest) {
    return apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: req, skipAuth: true });
  },
  login(req: LoginRequest) {
    return apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: req, skipAuth: true });
  },
  me() {
    return apiRequest<UserResponse>('/auth/me');
  },
};
