import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8000';
if (!process.env.EXPO_PUBLIC_BACKEND_URL) {
  console.warn('EXPO_PUBLIC_BACKEND_URL is not set. Falling back to http://localhost:8000');
}
const API = `${BASE}/api`;

const TOKEN_KEY = 'herride.token';
const ADMIN_TOKEN_KEY = 'herride.admin_token';

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}
export async function setToken(t: string | null) {
  if (t) await AsyncStorage.setItem(TOKEN_KEY, t);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}
export async function getAdminToken(): Promise<string | null> {
  return AsyncStorage.getItem(ADMIN_TOKEN_KEY);
}
export async function setAdminToken(t: string | null) {
  if (t) await AsyncStorage.setItem(ADMIN_TOKEN_KEY, t);
  else await AsyncStorage.removeItem(ADMIN_TOKEN_KEY);
}

type ApiOptions = RequestInit & { admin?: boolean; timeoutMs?: number };

export async function api(path: string, options: ApiOptions = {}) {
  const { admin, timeoutMs = 60000, headers: extraHeaders, ...rest } = options;
  const token = admin ? await getAdminToken() : await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extraHeaders as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...rest, headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const detail = data && (data.detail || data.message);
    const msg = typeof detail === 'string' ? detail : JSON.stringify(detail || data || `Request failed (${res.status})`);
    throw new Error(msg);
  }
  return data;
}
