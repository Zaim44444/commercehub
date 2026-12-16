import { fetch as expoFetch } from 'expo/fetch';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL;

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  if (!API_URL) {
    throw new Error('EXPO_PUBLIC_API_URL is missing.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const headers = new Headers(options.headers);

    if (options.body && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    console.log('API URL:', `${API_URL}${path}`);
    console.log('Request method:', options.method || 'GET');

    const request = options.body instanceof FormData ? expoFetch : fetch;
    const response = await request(`${API_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      const validationErrors =
        body?.errors && typeof body.errors === 'object'
          ? Object.values(body.errors)
              .flat()
              .filter((value): value is string => typeof value === 'string')
              .join('\n')
          : '';
    
      throw new ApiError(response.status,
        validationErrors ||
          body?.message ||
          body?.detail ||
          body?.title ||
          `Request failed (${response.status}).`,
      );
    }

    return body as T;
  } catch (error) {
    console.error('API request error:', error);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request timed out. Check your backend connection.');
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
