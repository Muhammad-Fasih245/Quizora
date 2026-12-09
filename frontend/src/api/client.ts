import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'quizora_token';
export const USER_STORAGE_KEY = 'quizora_user';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000';

type ToastKind = 'success' | 'error' | 'warning' | 'info';
type ToastNotifier = (type: ToastKind, title: string, message?: string) => void;

let toastNotifier: ToastNotifier | null = null;

export function registerToastNotifier(notifier: ToastNotifier | null): void {
  toastNotifier = notifier;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401) {
      const isAuthRoute =
        error.config?.url?.includes('/auth/login') ||
        error.config?.url?.includes('/auth/register');
      if (!isAuthRoute) {
        sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        sessionStorage.removeItem(USER_STORAGE_KEY);
      }
    } else if (status === 403) {
      // Never wipe sessionStorage or crash component state on 403 Forbidden
      const msg = extractErrorMessage(
        error,
        'You do not have permission to access this resource.',
      );
      toastNotifier?.('error', 'Access Denied (403)', msg);
    }
    return Promise.reject(error);
  },
);

export function resolveAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string' && msg.length > 0) return msg;
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
