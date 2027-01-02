import { expect, test } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

test('money-basics (grade1): рівень 1, полічити гроші до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'money-basics');
  // 1 клас — кружечки-варіанти (Balloons), без класу g-choice. Числові кнопки: спершу «1/2/3» рівнів (лише localhost), потім 4 варіанти.
  const numeric = page.locator('button').filter({ hasText: /^\d+$/ });
  const OPTIONS = 4;
  const choices = { nth: async (i: number) => numeric.nth((await numeric.count()) - OPTIONS + i) };
  let wrongChecked = false, shot = false;
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText('Порахуй, скільки тут грошей')).toBeVisible({ timeout: 6000 });
    // номінали з намальованих монет і купюр: <span>число</span><span>грн|коп</span>
    const sum = await page.evaluate(() => {
      const q = [...document.querySelectorAll('div')].find((d) => d.textContent === 'Порахуй, скільки тут грошей')!;
      const card = q.closest('div[class]')?.parentElement ?? q.parentElement!;
      return [...card.querySelectorAll('span')]
        .filter((s) => /^\d+$/.test(s.textContent ?? '') && /^(грн|коп)$/.test(s.nextElementSibling?.textContent ?? ''))
        .reduce((a, s) => a + Number(s.textContent), 0);
    });
    expect(sum, 'монет не знайдено').toBeGreaterThan(0);
    const texts = (await numeric.allInnerTexts()).map((t) => t.trim()).slice(-OPTIONS);
    expect(texts, `відповіді ${texts} без суми ${sum}`).toContain(String(sum));
    if (!shot) { await midShot(page, 'money-basics', info.project.name); shot = true; }
    if (!wrongChecked) {
      const wrong = texts.findIndex((t) => t !== String(sum));
      await expectWrongNotCounted(page, async () => { await (await choices.nth(wrong)).click(); });
      wrongChecked = true;
    }
    const before = await progress(page);
    await (await choices.nth(texts.indexOf(String(sum)))).click();
    if (i < 4) await expect.poll(() => progress(page), { timeout: 6000 }).not.toBe(before);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('money-basics', info.project.name, { done: true, wrongChecked });
});
