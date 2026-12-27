import { createApiClient } from '@storology/api-client';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://127.0.0.1:7100';
export const STOREFRONT_BASE_URL = (import.meta.env.VITE_STOREFRONT_BASE_URL as string | undefined) ?? 'http://127.0.0.1:7200';

export const api = createApiClient(API_BASE_URL);
