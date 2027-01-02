import { asChild, expect, expectNoSideScroll, test } from './app';

// Кабінет: дитина робила помилки в одній темі (гра «addition») → тема в «де важко»,
// кнопка веде в гру. Подій з бази немає (мережі нема) — кабінет бере локальний журнал.
test('кабінет: тема з помилками потрапляє в «де важко»', async ({ page }, info) => {
  await asChild(page, 'grade1');
  await page.addInitScript(() => {
    const now = Date.now();
    const rows = [1, 2, 3].map((i) => ({ at: now - i * 3600_000, gameId: 'addition', difficulty: 1, mistakes: 3, stars: 1, total: 5 }));
    localStorage.setItem('shk.log.v1.e2e-child', JSON.stringify(rows));
  });
  await page.goto('/parent');
  const hard = page.getByTestId('cabinet-hard');
  await expect(hard).toBeVisible();
  await expect(hard.getByText(/помилок \d+/)).toBeVisible();
  await expect(page.getByTestId('cabinet-program')).toBeVisible();
  await expectNoSideScroll(page);

  const practise = hard.getByRole('button', { name: 'Потренувати' }).first();
  await practise.scrollIntoViewIfNeeded();
  const box = await practise.boundingBox();
  expect(box!.height, 'ціль ≥ 44 px').toBeGreaterThanOrEqual(44);
  await hard.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `docs/night/shots/cabinet-${info.project.name}.png` });
  await practise.click();
  await expect(page).toHaveURL(/\/game\/addition/);
});

test('кабінет: без занять — порожні блоки, не помилка', async ({ page }) => {
  await asChild(page, 'grade1');
  await page.goto('/parent');
  await expect(page.getByTestId('cabinet-hard')).toContainText('Поки що нічого тривожного');
});
