import { expect, test } from '../app';
import { finishButton, midShot, note, openGame, progress } from './helpers';

test('tap-the-dot (preschool): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'tap-the-dot');
  const fly = page.getByRole('button', { name: 'світлячок' });
  await expect(fly).toHaveCount(1);
  // Світлячок рухається, тож «клік» Playwright (чекає нерухомості) не годиться: шлемо pointerdown, як палець.
  for (let hit = 1; hit <= 6; hit++) {
    const before = await progress(page);
    await fly.first().dispatchEvent('pointerdown');
    if (hit === 1) { await page.waitForTimeout(300); await midShot(page, 'tap-the-dot', info.project.name); }
    // морквинок 5 на 6 влучань: між сусідніми влучаннями прогрес може збігатись, тож перевіряємо лише перше
    if (hit === 1) await expect.poll(() => progress(page), { timeout: 4000 }).not.toBe(before);
    await page.waitForTimeout(800); // спалах і підліт нового світлячка
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  // L1: бджілки й «неправильного» дотику немає, помилку перевіряти нема чим.
  note('tap-the-dot', info.project.name, { done: true, wrongChecked: false });
});
