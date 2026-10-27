import { apiRequest } from '../lib/apiClient';
import type {
  AssistantRequest,
  AssistantResponse,
  CurrencyConfigResponse,
  ExecuteActionRequest,
  ExecuteActionResponse,
  NotificationResponse,
  PageResponse,
} from '../types/api';

/**
 * PULA AI. This app never runs a second AI implementation — every message
 * goes through the existing backend's /api/assistant endpoints, and every
 * mutating action it proposes must be confirmed by the user (see
 * ProposedAction.requiresConfirmation) before execute() is called. The
 * frontend must never call execute() without the user tapping Confirm.
 */
export const assistantApi = {
  interpret(req: AssistantRequest) {
    return apiRequest<AssistantResponse>('/assistant/interpret', { method: 'POST', body: req });
  },
  execute(req: ExecuteActionRequest) {
    return apiRequest<ExecuteActionResponse>('/assistant/execute', { method: 'POST', body: req });
  },
};

export const configApi = {
  currency() {
    return apiRequest<CurrencyConfigResponse>('/config/currency');
  },
};

export const notificationApi = {
  list(params?: { page?: number; size?: number }) {
    return apiRequest<PageResponse<NotificationResponse>>('/notifications', { query: params });
  },
  unreadCount() {
    return apiRequest<{ unread: number }>('/notifications/unread-count');
  },
  markRead(notificationId: string) {
    return apiRequest<void>(`/notifications/${notificationId}/read`, { method: 'POST' });
  },
};
