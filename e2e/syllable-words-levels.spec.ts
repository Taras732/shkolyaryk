import { mkdirSync } from 'node:fs';
import { asChild, expect, test } from './app';

// «Склади → слово»: складність задає кількість картинок у перевірці (1 — дві, 3 — чотири).
const SHOTS = new URL('../docs/night/shots/', import.meta.url);

for (const [level, count] of [[1, 2], [3, 4]] as const) {
  test(`syllable-words, рівень ${level}: ${count} картинки на вибір`, async ({ page }, info) => {
    await asChild(page, 'preschool');
    await page.goto('/game/syllable-words');
    if (level !== 1) await page.locator(`button[title="Рівень ${level}"]`).click();
    for (let i = 0; i < 3; i++) {
      const tile = page.locator('div[style*="cursor: grab"]');
      await expect(tile).toBeVisible();
      const b = (await tile.boundingBox())!;
      const track = (await tile.locator('..').boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      for (let s = 1; s <= 10; s++) await page.mouse.move(b.x + b.width / 2 + (track.width * s) / 10, b.y + b.height / 2);
      await page.mouse.up();
      await expect(tile).toHaveCount(0);
    }
    await expect(page.getByText('Знайди картинку слова, яке я скажу!')).toBeVisible({ timeout: 5000 });
    const balloons = page.locator('div[style*="padding: 4px 0px 10px"] > div > button');
    await expect(balloons).toHaveCount(count);
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: new URL(`review4-syllable-words-l${level}-${info.project.name}.png`, SHOTS).pathname });
  });
}
