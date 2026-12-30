import { expect, test } from '../app';
import { finishButton, midShot, note, openGame, progress } from './helpers';

const ALPHABET = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя';
const cmp = (a: string, b: string) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = ALPHABET.indexOf(a[i]) - ALPHABET.indexOf(b[i]);
    if (d) return d;
  }
  return a.length - b.length;
};

test('alpha-hyphen (grade2): рівень 1, слова за алфавітом до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade2', 'alpha-hyphen');
  const words = page.locator('button[style*="font-size: 18px"]');
  const chips = page.locator('span:text-matches("^\\\\d\\\\. ")');
  let wrongChecked = false, shot = false;
  for (let r = 0; r < 5; r++) {
    await expect(words).toHaveCount(5);
    const list = await words.allInnerTexts();
    const order = [...list].sort(cmp);
    if (!wrongChecked) {
      // помилка: слово, яке не перше за алфавітом, не зараховується
      await page.locator('button[style*="font-size: 18px"]', { hasText: new RegExp(`^${order[4]}$`) }).click();
      await page.waitForTimeout(500);
      await expect(chips).toHaveCount(0);
      await expect(words).toHaveCount(5);
      wrongChecked = true;
    }
    const before = await progress(page);
    for (let k = 0; k < 5; k++) {
      await page.locator('button[style*="font-size: 18px"]', { hasText: new RegExp(`^${order[k]}$`) }).click();
      await expect(chips).toHaveCount(k + 1);
      if (r === 0 && k === 1 && !shot) { await midShot(page, 'alpha-hyphen', info.project.name); shot = true; }
    }
    if (r < 4) await expect.poll(() => progress(page), { timeout: 6000 }).not.toBe(before);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('alpha-hyphen', info.project.name, { done: true, wrongChecked });
});
