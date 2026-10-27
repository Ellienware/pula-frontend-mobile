import { API_BASE_URL, API_PREFIX } from './config';
import { getToken } from './tokenStorage';
import { networkErrorMessage } from './networkMessages';

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/** Thrown when the request never reached the server (offline, DNS, timeout). */
export class NetworkError extends Error {
  constructor(message = "Couldn't reach PULA. Check your connection and try again.") {
    super(message);
    this.name = 'NetworkError';
  }
}

/**
 * Fired whenever the server rejects a request with 401. AuthContext subscribes
 * to this to clear session state and route back to login — this module has no
 * React dependency, so we use a tiny listener list instead of context/hooks.
 */
type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();
export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Skip attaching the Authorization header (login/register only). */
  skipAuth?: boolean;
  timeoutMs?: number;
  /**
   * Sent as an `Idempotency-Key` header. Only meaningful for endpoints the
   * backend documents as idempotency-aware (currently checkout) — passing
   * this elsewhere is harmless but does nothing.
   */
  idempotencyKey?: string;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(`${API_BASE_URL}${API_PREFIX}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/**
 * Core request function used by every services/*Api.ts module.
 *
 * Financial-action safety note: this function performs the request exactly
 * once per call — it never silently retries a POST (contribute, pay taxi,
 * checkout, etc). Callers are responsible for explicit user confirmation
 * before invoking a mutating request; see components/ConfirmDialog and the
 * contribute/pay-taxi flows.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, skipAuth = false, timeoutMs = 20000, idempotencyKey } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  if (!skipAuth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeout);
    // fetch() throws on network failure / abort — this is genuinely "unknown result",
    // never a confirmed failure, which matters a great deal for payment calls.
    throw new NetworkError(networkErrorMessage(method));
  }
  clearTimeout(timeout);

  if (response.status === 401) {
    unauthorizedListeners.forEach((l) => l());
    throw new ApiError(401, 'Session expired. Please log in again.');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let parsed: unknown = undefined;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const message = extractErrorMessage(parsed) ?? `Request failed (${response.status})`;
    throw new ApiError(response.status, message, parsed);
  }

  return parsed as T;
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>;
    if (typeof b.message === 'string') return b.message;
    if (typeof b.error === 'string') return b.error;
    // Spring validation errors often come back as { fieldErrors: { field: "msg" } } or similar;
    // fall back to a generic message rather than guessing the shape.
  }
  return undefined;
}
