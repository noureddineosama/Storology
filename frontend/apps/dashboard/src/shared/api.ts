import { createApiClient } from '@storology/api-client';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://127.0.0.1:7100';
export const STOREFRONT_BASE_URL = (import.meta.env.VITE_STOREFRONT_BASE_URL as string | undefined) ?? 'http://127.0.0.1:7200';
export const DASHBOARD_BASE_URL = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:7300';

const TAB_TOKEN_KEY = 'storology.tab_session';

export function getTabSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(TAB_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setTabSessionToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.sessionStorage.setItem(TAB_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(TAB_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function merchantPath(slug: string | null | undefined, section: string): string {
  const cleanSection = section.replace(/^\/+/, '');
  if (!slug) return `/${cleanSection}`;
  return `/merchant/${slug}/${cleanSection}`;
}

export const api = createApiClient(API_BASE_URL, {
  getTabToken: getTabSessionToken,
  setTabToken: setTabSessionToken
});
