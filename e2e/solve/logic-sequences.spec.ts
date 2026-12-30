import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

/** Наступне число ряду: крок (+d), подвоєння або «крок росте на 1». */
function next(seq: number[]): number {
  const d = seq.slice(1).map((v, i) => v - seq[i]);
  if (d.every((x) => x === d[0])) return seq[seq.length - 1] + d[0];
  if (seq.slice(1).every((v, i) => v === seq[i] * 2)) return seq[seq.length - 1] * 2;
  expect(d.slice(1).every((x, i) => x === d[i] + 1), `невідомий ряд: ${seq}`).toBe(true);
  return seq[seq.length - 1] + d[d.length - 1] + 1;
}

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`logic-sequences (${cl}): рівень 1 до фінішу`, async ({ page }, info) => {
    await openGame(page, cl, 'logic-sequences');
    let wrongChecked = false, shot = false;
    for (let i = 0; i < 5; i++) {
      await expect(page.getByText('Продовж ряд: яке число наступне?')).toBeVisible();
      const cards = await page.locator('div[style*="font-family: var(--font-round)"]').allInnerTexts();
      const seq = cards.filter((t) => /^\d+$/.test(t.trim())).map(Number);
      expect(seq.length, `ряд: ${cards}`).toBeGreaterThanOrEqual(3);
      const answer = next(seq);
      // варіанти — числові кнопки після «Рівень 1/2/3» (кнопки рівня теж мають цифри)
      const nums = page.locator('button').filter({ hasText: /^\d+$/ });
      const options = (await nums.allInnerTexts()).slice(3);
      expect(options, 'правильного числа немає серед варіантів').toContain(String(answer));
      const pickBtn = (v: string) => nums.filter({ hasText: new RegExp(`^${v}$`) }).last();
      if (!wrongChecked) {
        const wrong = options.find((o) => o !== String(answer))!;
        await expectWrongNotCounted(page, () => pickBtn(wrong).click());
        wrongChecked = true;
      }
      if (!shot) { await midShot(page, 'logic-sequences-' + cl, info.project.name); shot = true; }
      const before = await progress(page);
      await pickBtn(String(answer)).click();
      if (i < 4) await expect.poll(() => progress(page), { timeout: 5000 }).not.toBe(before);
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('logic-sequences-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
