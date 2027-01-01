import { useAuthStore } from '@/stores/useAuthStore';
import { cachedProfileIds, useProfileStore } from '@/stores/useProfileStore';
import { finishErasing } from './erase-queue';
import { syncFamily } from './family-sync';

/**
 * Запустити синхронізацію з поточним станом застосунку і, якщо з сервера прийшло
 * нове (інший пристрій сімʼї), перечитати профілі й прогрес у стор.
 */
export async function runFamilySync(): Promise<void> {
  // спершу доробити видалення, яке не дійшло: вхід, повернення мережі й кожна синхронізація йдуть через це місце
  await finishErasing();
  const user = useAuthStore.getState().user;
  const { loadProfiles, profiles, activeProfile } = useProfileStore.getState();
  if (!user) {
    if (await syncFamily(true, profiles.map((p) => p.id))) await loadProfiles();
    return;
  }
  // одразу після входу профілі ще не завантажені, або в сторі лишилась дитина іншого акаунта чи гість
  // (сторінка відкрилась раніше, ніж зʼявилась сесія) — перечитати саме дітей цього акаунта
  const own = cachedProfileIds(user.id);
  if (own.length === 0 || (activeProfile && !own.includes(activeProfile.id))) await loadProfiles(user.id);
  const before = cachedProfileIds(user.id);
  if (!(await syncFamily(false, before))) return;
  await loadProfiles(user.id);
  // зʼявилась дитина з іншого пристрою: її блоки перша відповідь пропустила, беремо їх зараз
  const now = cachedProfileIds(user.id);
  if (now.some((id) => !before.includes(id)) && (await syncFamily(false, now))) await loadProfiles(user.id);
}

let timer: number | undefined;

/** Після гри — з невеликою паузою, щоб кілька записів (прогрес, журнал, нагороди) пішли одним запитом. */
export function scheduleFamilySync(delayMs = 2000): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void runFamilySync(), delayMs);
}
