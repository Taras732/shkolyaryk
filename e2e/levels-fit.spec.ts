import type { Locator } from '@playwright/test';
import { expect, test } from './app';
import { openGame } from './solve/helpers';

// Дрібниці з проходу рівнів 2–3 (ніч 9): на телефоні ряд ламався на два рядки, крайні банки ховались за край.

const boxes = (l: Locator) => l.evaluateAll((els) => els.map((e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top }; }));

for (const [cl, level] of [['preschool', 1], ['preschool', 3], ['grade1', 2], ['grade3', 3]] as const) {
  test(`logic-sequences (${cl}, рівень ${level}): ряд чисел в один рядок і числа влазять у картки`, async ({ page }) => {
    await openGame(page, cl, 'logic-sequences');
    await page.getByTitle(`Рівень ${level}`).click();
    const cards = page.getByTestId('sequence-row').locator('> div');
    await expect(cards).toHaveCount(level === 1 || (cl === 'preschool' && level < 3) ? 4 : 5);
    const b = await boxes(cards);
    expect(new Set(b.map((x) => Math.round(x.t))).size, 'рядків').toBe(1);
    expect(b[0].l).toBeGreaterThanOrEqual(0);
    expect(b[b.length - 1].r).toBeLessThanOrEqual(page.viewportSize()!.width);
    // найширше можливе число теж не вилазить з картки
    const spill = await cards.evaluateAll((els) => els.map((e) => { e.textContent = '188'; return e.scrollWidth - e.clientWidth; }));
    expect(Math.max(...spill)).toBeLessThanOrEqual(0);
  });
}

test('big-numbers: знаки порівняння великі, не менші за цифри завдання', async ({ page }) => {
  await openGame(page, 'grade4', 'big-numbers');
  await page.getByTitle('Рівень 2').click();
  const sign = page.locator('button.g-choice span').filter({ hasText: /^[<>=]$/ });
  await expect(sign).toHaveCount(3);
  expect(await sign.first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(30);
});

test('pz-jugs, рівень 3: усі три банки цілком на екрані', async ({ page }) => {
  await openGame(page, 'grade1', 'pz-jugs');
  await page.getByTitle('Рівень 3').click();
  const jugs = page.getByRole('button', { name: /^Банка \d+ л/ });
  await expect(jugs).toHaveCount(3);
  for (const width of [page.viewportSize()!.width, 360, 320]) {
    await page.setViewportSize({ width, height: page.viewportSize()!.height });
    const b3 = await boxes(page.locator('.jugs-3 button'));
    expect(b3).toHaveLength(3);
    for (const b of b3) {
      expect(b.l, `ширина ${width}`).toBeGreaterThanOrEqual(0);
      expect(b.r, `ширина ${width}`).toBeLessThanOrEqual(width);
    }
  }
  await expect(page.getByRole('button', { name: /Почати спочатку/ })).toBeVisible();
});

test('pz-hanoi: «Почати спочатку» прибирає напис про велике кільце', async ({ page }) => {
  await openGame(page, 'grade1', 'pz-hanoi');
  const peg = (i: number) => page.getByRole('button', { name: `Паличка ${i}` });
  const warn = page.getByText('Велике кільце на мале класти не можна');
  await peg(1).click(); await peg(3).click();
  await peg(1).click(); await peg(3).click();
  await expect(warn).toBeVisible();
  await page.getByRole('button', { name: /Почати спочатку/ }).click();
  await expect(warn).toHaveCount(0);
});
