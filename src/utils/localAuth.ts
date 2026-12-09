import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const client = axios.create({ baseURL, timeout: 30000 });
let token: string | null = null;
let sessionGeneration = 0;
let authMode: 'local' | 'firebase' | null = null;

export function getDiscoveredAuthMode(): 'local' | 'firebase' | null {
  return authMode;
}

export function getLocalToken(): string | null {
  return token;
}

export function clearLocalToken(): void {
  sessionGeneration += 1;
  token = null;
}

export async function discoverAuthMode(): Promise<'local' | 'firebase'> {
  const response = await client.get('/auth/mode');
  const mode: unknown = response.data?.data?.mode;
  if (response.data?.success !== true || (mode !== 'local' && mode !== 'firebase')) {
    throw new Error('Invalid authentication configuration');
  }
  if (authMode !== mode) clearLocalToken();
  authMode = mode;
  return mode;
}

export async function authenticateLocal(
  action: 'login' | 'register',
  email: string,
  password: string,
): Promise<string> {
  if (authMode !== 'local') {
    throw new Error('Local authentication mode has not been confirmed');
  }
  clearLocalToken();
  const generation = sessionGeneration;
  const response = await client.post('/auth/' + action, { email, password });
  if (authMode !== 'local' || generation !== sessionGeneration) {
    throw new Error('Local authentication request superseded');
  }
  const value: unknown = response.data?.data?.token;
  if (response.data?.success !== true || typeof value !== 'string' || !value) {
    throw new Error('Invalid authentication response');
  }
  token = value;
  return value;
}

/** Identity returned by the backend, not a Firebase User. */
export interface LocalIdentity {
  id: string;
  email: string;
  uid: string;
}

export async function fetchLocalIdentity(): Promise<LocalIdentity> {
  const sessionToken = token;
  if (authMode !== 'local' || !sessionToken) {
    throw new Error('No local session');
  }
  try {
    const response = await client.get('/auth/me', {
      headers: { Authorization: 'Bearer ' + sessionToken },
    });
    const data = response.data?.data;
    if (authMode !== 'local' || token !== sessionToken) {
      throw new Error('Local session changed');
    }
    if (response.data?.success !== true ||
        typeof data?.id !== 'string' || !data.id ||
        typeof data?.email !== 'string' || !data.email ||
        typeof data?.firebaseUid !== 'string' || !data.firebaseUid.startsWith('local:')) {
      throw new Error('Invalid local identity');
    }
    return { id: data.id, email: data.email, uid: data.firebaseUid };
  } catch (error) {
    if (token === sessionToken) clearLocalToken();
    throw error;
  }
}
