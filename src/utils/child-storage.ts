import { childExists } from '@/school/erase-child-core';

/**
 * Запис даних дитини на пристрій. Усі ігри й екрани пишуть через нього, а не прямо в localStorage:
 * якщо дитину видалили (в іншій вкладці чи поки гра була відкрита), запис ігнорується.
 * Винятки сховища, як і в localStorage.setItem, ловить той, хто викликає.
 */
export function setChildItem(profileId: string, key: string, value: string): void {
  if (childExists(localStorage, profileId)) localStorage.setItem(key, value);
}

/** Чи дитина ще є на цьому пристрої. Сховище недоступне — вважаємо, що є. */
export function childOnDevice(profileId: string): boolean {
  try {
    return childExists(localStorage, profileId);
  } catch {
    return true;
  }
}
