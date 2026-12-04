import { expect, test } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';

test('breathing (preschool): дочекатись кінця', async ({ page }, info) => {
  test.setTimeout(90_000);
  await openGame(page, 'preschool', 'breathing');
  await expect(page.getByText('Вдих…')).toBeVisible();
  await page.waitForTimeout(1500);
  await midShot(page, 'breathing', info.project.name);
  await expect(page.getByText('Видих…')).toBeVisible({ timeout: 6000 }); // фаза змінюється кожні 4 с
  // 4 цикли × 2 фази × 4 с = 32 с
  await expect(finishButton(page)).toBeVisible({ timeout: 40_000 });
  note('breathing', info.project.name, { done: true, wrongChecked: false });
});
