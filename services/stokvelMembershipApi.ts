import { apiRequest } from '../lib/apiClient';
import type {
  AcceptInviteResult, CreatedInviteLink, DiscoverableStokvel, DiscoverFilter, InviteLink, InvitePreview, JoinRequest,
  JoinRequestStatus, MembershipSettings, Page,
} from '../lib/stokvelMembership';

const S = '/stokvels';

/** One row of the existing circle membership list. Contact details are deliberately not part of this view. */
export interface StokvelMember { membershipId: string; userId: string; fullName: string; role: string }

/**
 * Client for creating stokvels (the STOKVEL api: the generic circle endpoint refuses stokvels), discovery, invite links and
 * membership requests. It never decides who may do what: every call is checked again by the server, which keeps private stokvels
 * private. Nothing here adds anyone; joining happens only after a server-side approval or a valid invite.
 */
export const stokvelMembershipApi = {
  create: (payload: Record<string, unknown>) => apiRequest<{ circleId: string }>(S, { method: 'POST', body: payload }),

  discover: (f: DiscoverFilter = {}, page = 0) =>
    apiRequest<Page<DiscoverableStokvel>>(`${S}/discover`, {
      query: {
        page, size: 20, q: f.q?.trim() || undefined, type: f.type || undefined, frequency: f.frequency || undefined,
        minContribution: f.minContribution?.trim() || undefined, maxContribution: f.maxContribution?.trim() || undefined,
        area: f.area?.trim() || undefined,
      },
    }),
  requestToJoin: (circleId: string, message: string) =>
    apiRequest<JoinRequest>(`${S}/${encodeURIComponent(circleId)}/join-requests`, { method: 'POST', body: { message: message.trim() || undefined } }),
  mine: () => apiRequest<JoinRequest[]>(`${S}/join-requests/mine`),
  cancel: (circleId: string, requestId: string) =>
    apiRequest<JoinRequest>(`${S}/${encodeURIComponent(circleId)}/join-requests/${encodeURIComponent(requestId)}/cancel`, { method: 'POST', body: {} }),

  // ---- owner / admin ----
  settings: (circleId: string) => apiRequest<MembershipSettings>(`${S}/${encodeURIComponent(circleId)}/membership-settings`),
  saveSettings: (circleId: string, body: Record<string, unknown>) =>
    apiRequest<MembershipSettings>(`${S}/${encodeURIComponent(circleId)}/membership-settings`, { method: 'PUT', body }),
  requests: (circleId: string, status?: JoinRequestStatus) =>
    apiRequest<JoinRequest[]>(`${S}/${encodeURIComponent(circleId)}/join-requests`, { query: { status } }),
  approve: (circleId: string, requestId: string) =>
    apiRequest<JoinRequest>(`${S}/${encodeURIComponent(circleId)}/join-requests/${encodeURIComponent(requestId)}/approve`, { method: 'POST', body: {} }),
  reject: (circleId: string, requestId: string) =>
    apiRequest<JoinRequest>(`${S}/${encodeURIComponent(circleId)}/join-requests/${encodeURIComponent(requestId)}/reject`, { method: 'POST', body: {} }),
  links: (circleId: string) => apiRequest<InviteLink[]>(`${S}/${encodeURIComponent(circleId)}/invite-links`),
  createLink: (circleId: string, expiresInDays: number, maxUses: number) =>
    apiRequest<CreatedInviteLink>(`${S}/${encodeURIComponent(circleId)}/invite-links`, { method: 'POST', body: { expiresInDays, maxUses } }),
  revokeLink: (circleId: string, linkId: string) =>
    apiRequest<InviteLink>(`${S}/${encodeURIComponent(circleId)}/invite-links/${encodeURIComponent(linkId)}/revoke`, { method: 'POST', body: {} }),

  // ---- invitations ----
  preview: (code: string) => apiRequest<InvitePreview>(`${S}/invite-links/preview`, { method: 'POST', body: { code } }),
  accept: (code: string) => apiRequest<AcceptInviteResult>(`${S}/invite-links/accept`, { method: 'POST', body: { code } }),

  // ---- the existing membership list ----
  members: (circleId: string) => apiRequest<StokvelMember[]>(`/circles/${encodeURIComponent(circleId)}/members`),
};

/** Error shape used by the shared friendlyMembershipError: ApiError carries the HTTP status, NetworkError has none. */
export function membershipErrorOf(err: unknown): { status?: number; message?: string } {
  const e = err as { status?: unknown; message?: unknown };
  return { status: typeof e?.status === 'number' ? e.status : undefined, message: typeof e?.message === 'string' ? e.message : undefined };
}
