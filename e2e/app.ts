import { test as base, expect, type Page } from '@playwright/test';

export type ClassLevel = 'preschool' | 'grade1' | 'grade2' | 'grade3' | 'grade4';

const AGE: Record<ClassLevel, string> = {
  preschool: '5-6', grade1: '6-7', grade2: '7-8', grade3: '7-8', grade4: '7-8',
};

/** Дитина-гість у localStorage: вхід і база для перевірок не потрібні. */
export async function asChild(page: Page, classLevel: ClassLevel) {
  await page.addInitScript(
    ([cl, age]) => {
      if (localStorage.getItem('shk_guest_profiles')) return;
      localStorage.setItem('shk_guest_profiles', JSON.stringify([{
        id: 'e2e-child', nickname: 'Тест', age_group: age, class_level: cl,
        avatar_id: 'rabbit', total_stars: 0, created_at: '2026-01-01T00:00:00.000Z',
      }]));
      localStorage.setItem('shk_guest_active_profile_id', 'e2e-child');
    },
    [classLevel, AGE[classLevel]],
  );
}

/** Тест падає на будь-якому винятку сторінки; назовні нічого не ходить. */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
      await use();
      expect(errors, 'винятки на сторінці').toEqual([]);
    },
    { auto: true },
  ],
});

export async function expectNoSideScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(extra, 'сторінка ширша за екран, px').toBeLessThanOrEqual(0);
}

export { expect };
