import { createApiClient } from '@storology/api-client';

export const PUBLIC_API_URL =
  (typeof import.meta !== 'undefined' && (import.meta.env?.PUBLIC_API_BASE_URL as string | undefined)) ||
  'http://127.0.0.1:7100';

export const INTERNAL_API_URL =
  (typeof process !== 'undefined' && process.env?.INTERNAL_API_BASE_URL) ||
  PUBLIC_API_URL;

export const DASHBOARD_URL =
  (typeof import.meta !== 'undefined' && (import.meta.env?.PUBLIC_DASHBOARD_BASE_URL as string | undefined)) ||
  'http://127.0.0.1:7300';

export const browserApi = createApiClient(PUBLIC_API_URL);
export const serverApi = createApiClient(INTERNAL_API_URL);
