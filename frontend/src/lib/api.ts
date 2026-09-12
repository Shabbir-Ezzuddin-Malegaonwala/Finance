import type {
  ApiEnvelope,
  ApiErrorBody,
  ApiErrorCode,
  ApiErrorContext,
  AuthSession,
} from '@/types/api';

const API_BASE: string = import.meta.env.VITE_API_BASE ?? '/api';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly requestId?: string;
  readonly context?: ApiErrorContext;

  constructor(body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.code = body.code;
    this.requestId = body.requestId;
    this.context = body.context;
  }
}

let accessToken: string | null = null;
const tokenListeners = new Set<() => void>();

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  tokenListeners.forEach((notify) => notify());
}

export function subscribeAccessToken(listener: () => void) {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}

export type QueryParams = Record<string, string | number | boolean | undefined>;
export type RequestOptions = { signal?: AbortSignal };

type RequestSpec = {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  params?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
};

async function sendWithBearer(spec: RequestSpec): Promise<Response> {
  const url = new URL(`${API_BASE}${spec.path}`, window.location.origin);
  Object.entries(spec.params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  });
  const headers = new Headers({ Accept: 'application/json' });
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (spec.body !== undefined) headers.set('Content-Type', 'application/json');
  try {
    return await fetch(url, {
      method: spec.method,
      headers,
      credentials: 'include',
      body: spec.body === undefined ? undefined : JSON.stringify(spec.body),
      signal: spec.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError({ code: 'REQUEST_ABORTED', message: 'Request cancelled' });
    }
    throw new ApiError({ code: 'NETWORK_ERROR', message: "Can't reach the server" });
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
  return new ApiError(
    body ?? {
      code: 'INTERNAL_ERROR',
      message: `Unexpected ${response.status} response`,
      requestId: response.headers.get('X-Request-Id') ?? undefined,
    },
  );
}

let refreshInFlight: Promise<AuthSession> | null = null;

async function requestRefresh(): Promise<AuthSession> {
  const response = await sendWithBearer({ method: 'POST', path: '/auth/refresh' });
  if (response.status === 401) {
    setAccessToken(null);
    throw new ApiError({ code: 'AUTH_REFRESH_INVALID', message: 'Session expired' });
  }
  if (!response.ok) throw await toApiError(response);
  const { data: session } = (await response.json()) as ApiEnvelope<AuthSession>;
  setAccessToken(session.accessToken);
  return session;
}

export function refreshSession(): Promise<AuthSession> {
  refreshInFlight ??= requestRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function requestResponse(spec: RequestSpec): Promise<Response> {
  const response = await sendWithBearer(spec);
  if (response.ok) return response;
  const failure = await toApiError(response);
  if (failure.code !== 'AUTH_TOKEN_EXPIRED') throw failure;
  await refreshSession();
  const retried = await sendWithBearer(spec);
  if (retried.ok) return retried;
  throw await toApiError(retried);
}

async function request<T>(spec: RequestSpec): Promise<T> {
  const response = await requestResponse(spec);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function get<T>(path: string, params?: QueryParams, options?: RequestOptions) {
  return request<T>({ method: 'GET', path, params, signal: options?.signal });
}

export function post<T>(path: string, body?: unknown, options?: RequestOptions) {
  return request<T>({ method: 'POST', path, body, signal: options?.signal });
}

export function patch<T>(path: string, body?: unknown, options?: RequestOptions) {
  return request<T>({ method: 'PATCH', path, body, signal: options?.signal });
}

export function put<T>(path: string, body?: unknown, options?: RequestOptions) {
  return request<T>({ method: 'PUT', path, body, signal: options?.signal });
}

export function del<T>(path: string, options?: RequestOptions) {
  return request<T>({ method: 'DELETE', path, signal: options?.signal });
}

export function postForResponse(path: string, body?: unknown, options?: RequestOptions) {
  return requestResponse({ method: 'POST', path, body, signal: options?.signal });
}

export function getForResponse(path: string, params?: QueryParams, options?: RequestOptions) {
  return requestResponse({ method: 'GET', path, params, signal: options?.signal });
}
