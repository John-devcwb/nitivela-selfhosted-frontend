import axios from 'axios';

import { resolveApiBaseUrl } from './apiBase';

const baseURL = resolveApiBaseUrl(import.meta.env);
const client = axios.create({ baseURL, timeout: 30000 });
const TOKEN_KEY = 'nitivela-local-token';
const EMAIL_KEY = 'nitivela-local-email';
let token: string | null = null;

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function getLocalToken(): string | null {
  if (!token) token = storage()?.getItem(TOKEN_KEY) ?? null;
  return token;
}

export function clearLocalToken(): void {
  token = null;
  storage()?.removeItem(TOKEN_KEY);
  storage()?.removeItem(EMAIL_KEY);
}

/** Decode (not verify — the backend verifies) a local JWT for display/session restore. */
export function decodeLocalToken(value: string): { uid: string; expiresAt: number } | null {
  const parts = value.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof payload?.sub !== 'string' || !payload.sub) return null;
    if (!Number.isSafeInteger(payload?.exp) || payload.exp * 1000 <= Date.now()) return null;
    return { uid: payload.sub, expiresAt: payload.exp * 1000 };
  } catch {
    return null;
  }
}

/** Restored local session user, or null when absent/expired. */
export function getLocalSession(): { uid: string; email: string } | null {
  const current = getLocalToken();
  const email = storage()?.getItem(EMAIL_KEY);
  if (!current || !email) return null;
  const decoded = decodeLocalToken(current);
  if (!decoded) {
    clearLocalToken();
    return null;
  }
  return { uid: decoded.uid, email };
}

export async function discoverAuthMode(): Promise<'local' | 'firebase'> {
  const response = await client.get('/auth/mode');
  const mode: unknown = response.data?.data?.mode;
  if (response.data?.success !== true || (mode !== 'local' && mode !== 'firebase')) {
    throw new Error('Invalid authentication configuration');
  }
  return mode;
}

export async function authenticateLocal(
  action: 'login' | 'register',
  email: string,
  password: string,
): Promise<string> {
  const response = await client.post('/auth/' + action, { email, password });
  const value: unknown = response.data?.data?.token;
  if (response.data?.success !== true || typeof value !== 'string' || !value) {
    throw new Error('Invalid authentication response');
  }
  token = value;
  storage()?.setItem(TOKEN_KEY, value);
  storage()?.setItem(EMAIL_KEY, email);
  return value;
}
