import { asChild, test, expect } from './app';

// Ніч 5: кнопки «назад», «План», «Аркуш», вибір класу на старих екранах були нижчі за 44 px.
async function passGate(page: import('@playwright/test').Page) {
  const q = await page.getByText(/^\d+ [×+] \d+ = \?$/).innerText();
  const [a, op, b] = q.replace(' = ?', '').split(' ');
  await page.getByPlaceholder('Введіть число').fill(String(op === '×' ? +a * +b : +a + +b));
  await page.getByPlaceholder('Введіть число').press('Enter');
}

for (const r of ['parents', 'family', 'after-school', 'homework', 'day', 'family-gate']) {
  test(`/${r}: кнопки не менші за 44 px`, async ({ page }, info) => {
    if (r === 'parents') {
      // перемикач дітей (select) є лише коли дітей двоє і більше
      await page.addInitScript(() => {
        if (localStorage.getItem('shk_guest_profiles')) return;
        const kid = (id: string, nickname: string) => ({ id, nickname, age_group: '7-8', class_level: 'grade2', avatar_id: 'rabbit', total_stars: 0, created_at: '2026-01-01T00:00:00.000Z' });
        localStorage.setItem('shk_guest_profiles', JSON.stringify([kid('e2e-child', 'Тест'), kid('e2e-child-2', 'Тест 2')]));
        localStorage.setItem('shk_guest_active_profile_id', 'e2e-child');
      });
    }
    await asChild(page, 'grade2');
    await page.goto(r === 'family-gate' ? '/family' : `/${r}`);
    if (r === 'family-gate') await expect(page.getByLabel('Закрити')).toBeVisible(); // замок відкритий, passGate не викликаємо
    if (r === 'day') await expect(page.getByRole('button', { name: /▶/ }).first()).toBeVisible();
    if (r === 'parents') await expect(page.locator('select')).toBeVisible();
    if (r === 'family') {
      await passGate(page);
      await expect(page.getByRole('button', { name: /План/ })).toBeVisible();
    }
    await page.waitForTimeout(600);
    await page.screenshot({ path: `docs/night/shots/tap-${r}-${info.project.name}-after.png`, fullPage: true });
    const small = await page.evaluate(() => [...document.querySelectorAll('button, a, select')]
      .filter((e) => !e.closest('[data-dev]') && (e.textContent || '').trim() !== 'DEV') // плашка DEV є лише на localhost
      .map((e) => { const b = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 25), w: Math.round(b.width), h: Math.round(b.height) }; })
      .filter((x) => x.w > 0 && x.h > 0 && (x.w < 43.5 || x.h < 43.5)));
    expect(small, 'елементи менші за 44 px').toEqual([]);
  });
}
