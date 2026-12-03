import { asChild, expect, expectNoSideScroll, test, type ClassLevel } from './app';

test('перший вхід відкривається', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button').first()).toBeVisible();
  await expectNoSideScroll(page);
});

for (const cl of ['preschool', 'grade1', 'grade2', 'grade3', 'grade4'] satisfies ClassLevel[]) {
  test(`головна: ${cl}`, async ({ page }) => {
    await asChild(page, cl);
    await page.goto('/hub');
    await expect(page.getByRole('button').first()).toBeVisible();
    await expect(page).toHaveURL(/\/hub$/);
    await expectNoSideScroll(page);
  });
}

const GAMES: [string, ClassLevel][] = [
  ['counting', 'preschool'],
  ['uk-letters', 'grade1'],
  ['times-tables', 'grade2'],
  ['sudoku', 'grade3'],
];
for (const [id, cl] of GAMES) {
  test(`гра відкривається: ${id}, ${cl}`, async ({ page }) => {
    await asChild(page, cl);
    await page.goto(`/game/${id}`);
    await expect(page.getByText('Завантаження…')).toHaveCount(0);
    await expect(page.getByText('Такої гри немає.')).toHaveCount(0);
    await expect(page.getByRole('button').nth(1)).toBeVisible();
    await expectNoSideScroll(page);
  });
}
