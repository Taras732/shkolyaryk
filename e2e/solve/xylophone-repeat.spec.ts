import { expect, test } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

test('xylophone-repeat (preschool): рівень 1 до фінішу', async ({ page }, info) => {
  await openGame(page, 'preschool', 'xylophone-repeat');
  const bar = (n: number) => page.getByRole('button', { name: `Пластинка ${n + 1}` });
  // Мелодії в розмітці немає: підглядаємо, яка пластинка світиться (box-shadow-ореол) під час гри друга.
  await page.evaluate(() => {
    const w = window as unknown as { __lit: number[] };
    w.__lit = [];
    let prev = -1;
    new MutationObserver(() => {
      const bars = [...document.querySelectorAll('button[aria-label^="Пластинка "]')];
      const now = bars.findIndex((b) => (b as HTMLElement).style.boxShadow.includes('22px'));
      if (now !== -1 && now !== prev) w.__lit.push(now);
      prev = now;
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] });
  });
  const lit = () => page.evaluate(() => (window as unknown as { __lit: number[] }).__lit.slice());
  let wrongChecked = false, shot = false;
  for (let i = 0; i < 5; i++) {
    // кількість нот = кількість крапок прогресу під ксилофоном
    const len = await page.locator('span[style*="width: 14px"][style*="height: 14px"]').count();
    expect(len).toBe(2);
    await expect.poll(async () => (await lit()).length, { timeout: 8000 }).toBeGreaterThanOrEqual(len);
    const seq = (await lit()).slice(0, len);
    await page.waitForTimeout(900); // друг дограє, ввід відкривається
    if (!wrongChecked) {
      // помилка: перша нота не та — друг грає ще раз, прогрес не росте
      await expectWrongNotCounted(page, () => bar((seq[0] + 1) % 4).click());
      wrongChecked = true;
      await page.waitForTimeout(400); // 2,6 с очікування вже покрили повторне програвання (≈2,3 с)
    }
    const before = await progress(page);
    for (const [k, n] of seq.entries()) {
      await bar(n).click();
      if (k === 0 && !shot) { await midShot(page, 'xylophone-repeat', info.project.name); shot = true; }
    }
    if (i < 4) {
      await expect.poll(() => progress(page), { timeout: 6000 }).not.toBe(before);
      await page.evaluate(() => { (window as unknown as { __lit: number[] }).__lit.length = 0; });
    }
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('xylophone-repeat', info.project.name, { done: true, wrongChecked });
});
