import { readFileSync } from 'node:fs';
import { asChild, expect, expectNoSideScroll, test, type ClassLevel } from './app';

// Список береться з реєстру (його пише e2e/export-games-list.vitest.ts перед e2e):
// нова гра потрапляє сюди сама.
const LIST: [string, ClassLevel][] = JSON.parse(
  readFileSync(new URL('./games.generated.json', import.meta.url), 'utf8'),
);

test('список ігор не порожній', () => {
  expect(LIST.length).toBeGreaterThan(0);
});

for (const [id, cl] of LIST) {
  test(`гра відкривається: ${id}, ${cl}`, async ({ page }) => {
    await asChild(page, cl);
    await page.goto(`/game/${id}`);
    await expect(page.getByText('Завантаження…')).toHaveCount(0);
    await expect(page.getByText('Такої гри немає.')).toHaveCount(0);
    await expect(page.getByRole('button').nth(1)).toBeVisible();
    await expectNoSideScroll(page);
  });
}
