import { createApiClient } from '@storology/api-client';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:5000';
export const STOREFRONT_BASE_URL = (import.meta.env.VITE_STOREFRONT_BASE_URL as string | undefined) ?? 'http://localhost:4321';

export const api = createApiClient(API_BASE_URL);
