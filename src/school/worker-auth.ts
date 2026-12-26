import { useAuthStore } from '@/stores/useAuthStore';
import { loadFamilyCode } from './homework';

/**
 * Заголовок доступу до воркера: токен акаунта з поточної сесії. Чиї це дані, вирішує лише він.
 * Сімейний код на пристрої тільки вмикає спільний прогрес, на сервер звідси не йде.
 * Без коду, без сесії чи з гостьовим входом — null, запит тихо не йде.
 */
export function workerAuthHeaders(): Record<string, string> | null {
  const { session, user } = useAuthStore.getState();
  if (!loadFamilyCode() || !session?.access_token || (session.user ?? user)?.is_anonymous) return null;
  return { Authorization: `Bearer ${session.access_token}` };
}
