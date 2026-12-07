import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { syncFamily } from './family-sync';

/**
 * Запустити синхронізацію з поточним станом застосунку і, якщо з сервера прийшло
 * нове (інший пристрій сімʼї), перечитати профілі й прогрес у стор.
 */
export async function runFamilySync(): Promise<void> {
  const user = useAuthStore.getState().user;
  const { loadProfiles } = useProfileStore.getState();
  // одразу після входу профілі ще не завантажені: без них синхронізація не знає, кого слати
  if (user && useProfileStore.getState().profiles.length === 0) await loadProfiles(user.id);
  const { profiles } = useProfileStore.getState();
  const changed = await syncFamily(!user, profiles.map((p) => p.id));
  if (changed) await loadProfiles(user?.id);
}

let timer: number | undefined;

/** Після гри — з невеликою паузою, щоб кілька записів (прогрес, журнал, нагороди) пішли одним запитом. */
export function scheduleFamilySync(delayMs = 2000): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void runFamilySync(), delayMs);
}
