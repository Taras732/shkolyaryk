import { expect, test } from '../app';
import { finishButton, midShot, note, openGame, progress } from './helpers';

test('write-digits (grade1): рівень 1, обвести цифри до фінішу', async ({ page }, info) => {
  await openGame(page, 'grade1', 'write-digits');
  const svg = page.locator('svg[viewBox="0 0 100 140"]');
  const green = svg.locator('path[stroke="#22C55E"]');
  let wrongChecked = false, shot = false;
  for (let r = 0; r < 5; r++) {
    await expect(svg).toBeVisible();
    // штрихи цифри: товстий пунктир (#C7D2FE), точки з атрибута d
    const strokes: number[][][] = await svg.locator('path[stroke="#C7D2FE"]').evaluateAll((ps) =>
      ps.map((p) => (p.getAttribute('d') ?? '').split(/[ML]/).filter(Boolean).map((s) => s.trim().split(' ').map(Number))));
    expect(strokes.length).toBeGreaterThan(0);
    const box = (await svg.boundingBox())!;
    const at = ([x, y]: number[]) => [box.x + (x / 100) * box.width, box.y + (y / 140) * box.height] as const;

    if (!wrongChecked) {
      // каракулі в кутку, далеко від цифри: штрих не зараховано
      const [x0, y0] = at([95, 135]);
      await page.mouse.move(x0, y0);
      await page.mouse.down();
      for (let i = 0; i < 6; i++) await page.mouse.move(x0 - i * 3, y0 - i * 2);
      await page.mouse.up();
      await expect(green).toHaveCount(0);
      wrongChecked = true;
    }
    const before = await progress(page);
    for (const [si, s] of strokes.entries()) {
      const [sx, sy] = at(s[0]);
      await page.mouse.move(sx, sy);
      await page.mouse.down();
      for (let i = 1; i < s.length; i++) {
        const [ax, ay] = s[i - 1], [bx, by] = s[i];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
        for (let k = 1; k <= n; k++) { const [px, py] = at([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]); await page.mouse.move(px, py); }
        if (!shot && si === 0 && i === Math.ceil(s.length / 2)) { await midShot(page, 'write-digits', info.project.name); shot = true; }
      }
      await page.mouse.up();
    }
    if (r < 4) await expect.poll(() => progress(page), { timeout: 6000, message: 'цифру не зараховано' }).not.toBe(before);
  }
  await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
  note('write-digits', info.project.name, { done: true, wrongChecked });
});
