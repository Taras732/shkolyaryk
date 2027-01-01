import { asChild, expect, test } from './app';

// «Знайди пару», 8 пар (середній рівень школяра): 3 зірки до 4 помилок, 2 — до 8, далі 1.
for (const [mistakes, stars] of [[4, 3], [8, 2], [9, 1]] as const) {
  test(`8 пар, помилок ${mistakes}: зірок ${stars}`, async ({ page }) => {
    await asChild(page, 'grade1');
    await page.goto('/game/memory-pairs');
    await page.locator('button[title="Рівень 2"]').tap();
    const grid = page.locator('button[type="button"]:has(span:text("★"))');
    await expect(grid).toHaveCount(16);
    const faces = await grid.evaluateAll((bs) => bs.map((b) => [...b.querySelectorAll('span')].map((s) => s.textContent).find((t) => t !== '★')!));
    const other = faces.findIndex((f) => f !== faces[0]);
    // перше відкриття двох карток — ще не помилка, кожне наступне — помилка
    for (let k = 0; k <= mistakes; k++) {
      await grid.nth(0).tap();
      await grid.nth(other).tap();
      await expect(grid.nth(0)).toHaveAttribute('aria-label', 'закрита картка');
      await expect(grid.nth(0)).toBeEnabled();
    }
    for (const f of new Set(faces)) for (const [i, x] of faces.entries()) if (x === f) await grid.nth(i).tap();
    await expect(page.getByRole('button', { name: 'Ще раз' })).toBeVisible();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('shk_guest_progress') ?? '{}')['e2e-child']?.['memory-pairs']);
    await expect.poll(saved).toMatchObject({ stars, history: { mistakes } });
  });
}
