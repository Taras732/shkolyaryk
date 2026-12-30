import { asChild, expect, expectNoSideScroll, test } from './app';

// Ніч 6: екрани, не оглянуті уночі 5. Знімки на обох ширинах, без бокового скролу.
const shot = (name: string) => `docs/night/shots/${name}-6.png`;

test('/family: замок і кабінет за ним', async ({ page }, info) => {
  await asChild(page, 'grade2');
  await page.goto('/family');
  await expect(page.getByPlaceholder('Введіть число')).toBeVisible();
  await expectNoSideScroll(page);
  await page.screenshot({ path: shot(`family-gate-${info.project.name}`) });
  const q = await page.getByText(/^\d+ [×+] \d+ = \?$/).innerText();
  const [a, op, b] = q.replace(' = ?', '').split(' ');
  await page.getByPlaceholder('Введіть число').fill(String(op === '×' ? +a * +b : +a + +b));
  await page.getByPlaceholder('Введіть число').press('Enter');
  await expect(page.getByText('Для батьків')).toBeVisible();
  await page.getByRole('button', { name: /План/ }).first().click();
  await expectNoSideScroll(page);
  await page.screenshot({ path: shot(`family-open-${info.project.name}`), fullPage: true });
});

test('/placement: після першої відповіді', async ({ page }, info) => {
  await asChild(page, 'grade2');
  await page.goto('/placement');
  await page.getByRole('button', { name: /Почати/ }).click();
  await expect(page.getByText('Обери правильну відповідь')).toBeVisible();
  await page.screenshot({ path: shot(`placement-q1-${info.project.name}`), fullPage: true });
  await page.getByRole('button', { name: /^\d+$/ }).first().click();
  await expect(page.getByText('Запитання 2')).toBeVisible();
  await page.waitForTimeout(500);
  await expectNoSideScroll(page);
  await page.screenshot({ path: shot(`placement-q2-${info.project.name}`), fullPage: true });
});

test('/homework: з вибраним учнем', async ({ page }, info) => {
  await asChild(page, 'grade2');
  await page.goto('/homework');
  await expect(page.getByText('Що в завданні?')).toBeVisible();
  await expectNoSideScroll(page);
  await page.screenshot({ path: shot(`homework-child-${info.project.name}`), fullPage: true });
});
