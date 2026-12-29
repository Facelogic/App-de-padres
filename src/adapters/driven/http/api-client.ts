/**
 * The wire to the Recojo Seguro API: JSON bodies, the session cookie (`credentials: 'include'`)
 * and the envelope (`{ status: true, data }` or `{ error }`).
 * - No answer (no internet, timeout): OfflineError.
 * - 401 outside a sign-in: SessionExpiredError.
 * - A read (GET) the server failed to answer (5xx) is tried once more: those failures pass. What
 *   saves is never repeated, it could be saved twice.
 * - Any other error: ApiError, with the HTTP status and the API's message.
 */
import { ApiError, OfflineError, SessionExpiredError } from '@/application/shared/errors';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface RequestOptions {
  readonly body?: unknown;
  /** A sign-in: its 401 means wrong credentials, not an ended session. */
  readonly authenticating?: boolean;
}

export interface ApiClient {
  /** The `data` of the answer. */
  request<T>(method: HttpMethod, path: string, options?: RequestOptions): Promise<T>;
}

const TIMEOUT_MS = 20_000;
const RETRY_AFTER_MS = 600;

const messageOf = (body: unknown, status: number): string => {
  if (body && typeof body === 'object') {
    const { error, message } = body as { error?: unknown; message?: unknown };
    if (typeof error === 'string') return error;
    if (typeof message === 'string') return message;
  }
  return `El servidor respondió ${String(status)}.`;
};

export function fetchApiClient(baseUrl: string, fetchFn: typeof fetch = fetch): ApiClient {
  const base = baseUrl.replace(/\/$/, '');
  async function send(method: HttpMethod, path: string, { body }: RequestOptions) {
    try {
      return await fetchFn(`${base}${path}`, {
        method,
        credentials: 'include',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new OfflineError();
    }
  }
  return {
    async request<T>(method: HttpMethod, path: string, options: RequestOptions = {}) {
      let response = await send(method, path, options);
      if (method === 'GET' && response.status >= 500) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
        response = await send(method, path, options);
      }
      const body: unknown =
        response.status === 204 ? null : await response.json().catch(() => null);
      if (response.status === 401 && !options.authenticating) throw new SessionExpiredError();
      if (!response.ok) throw new ApiError(response.status, messageOf(body, response.status));
      if (body && typeof body === 'object' && 'data' in body) return (body as { data: T }).data;
      return body as T;
    },
  };
}

/** The HTTP status of a failure, or null when it is not an API error. */
export const statusOf = (e: unknown) => (e instanceof ApiError ? e.status : null);
