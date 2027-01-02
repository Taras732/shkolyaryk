import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Заголовок доступу до воркера: токен акаунта з поточної сесії.
 * Без сесії (гість, старе встановлення) повертає null — запит тихо не йде.
 */
export function workerAuthHeaders(): Record<string, string> | null {
  const token = useAuthStore.getState().session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : null;
}
