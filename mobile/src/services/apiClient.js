import { resolveApiBaseUrl } from '../config/api';
import { getStoredAuthToken } from './storage';

const REQUEST_TIMEOUT_MS = 8000;

export class ApiClientError extends Error {
  constructor(message, attemptedUrl, code, statusCode) {
    super(message);
    this.attemptedUrl = attemptedUrl;
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * HTTP client that automatically attaches the stored Bearer session token
 * and surfaces the exact attempted URL on network or timeout failures.
 */
export async function apiFetch(path, init = {}) {
  const [baseUrl, token] = await Promise.all([resolveApiBaseUrl(), getStoredAuthToken()]);
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fullUrl = `${baseUrl}/api${normalizedPath}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(fullUrl, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });

    const text = await response.text();
    const parsed = text ? JSON.parse(text) : null;

    if (!response.ok) {
      throw new ApiClientError(
        parsed?.error?.message ?? `Request failed with status ${response.status}`,
        fullUrl,
        parsed?.error?.code ?? 'HTTP_ERROR',
        response.status,
      );
    }

    return parsed;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }

    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError(
        `Timed out after ${REQUEST_TIMEOUT_MS / 1000}s while connecting to backend.`,
        fullUrl,
        'TIMEOUT',
      );
    }

    const detail = err instanceof Error ? err.message : 'Unknown network error';
    throw new ApiClientError(`Cannot reach backend (${detail}).`, fullUrl, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchHealth() {
  const baseUrl = await resolveApiBaseUrl();
  const health = await apiFetch('/health');
  return { baseUrl, health };
}
