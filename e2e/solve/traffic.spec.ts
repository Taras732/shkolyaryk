import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { finishButton, midShot, note, openGame } from './helpers';
import { SIZE, at, canGo, pos, solve, type Car } from './traffic-rules';

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`traffic (${cl}): рівень 1, червона машина виїжджає з усіх заторів`, async ({ page }, info) => {
    await openGame(page, cl, 'traffic');
    const rounds = 3; // PLAN у грі: дошкілля 3, 1 клас (рівень 1) 3
    let shot = false, wrongChecked = false;
    for (let r = 0; r < rounds; r++) {
      const buttons = page.getByRole('button', { name: /^(Червона машина|Машина \d+)$/ });
      await expect(buttons.first()).toBeVisible({ timeout: 6000 });
      await expect(buttons.first()).toHaveAttribute('aria-label', 'Червона машина');
      // поле з розмітки: left/top/width/height у відсотках від 6 клітинок
      const cars: Car[] = await buttons.evaluateAll((bs, size) => bs.map((b) => {
        const st = (b as HTMLElement).style, f = (v: string) => Math.round((parseFloat(v) * size) / 100);
        const w = f(st.width), h = f(st.height);
        return { col: f(st.left), row: f(st.top), len: Math.max(w, h), horizontal: w >= h };
      }), SIZE);
      expect(cars[0].horizontal && cars[0].row === 2, 'червона в третьому ряду').toBe(true);
      const moves = solve(cars);
      expect(moves, `затор не розвʼязати: ${JSON.stringify(cars)}`).not.toBeNull();

      if (!wrongChecked) {
        // Помилка: стрілка в бік, де зайнято, — «Туди не проїхати», машина на місці.
        for (let i = 0; i < cars.length && !wrongChecked; i++) for (const d of [-1, 1] as const) {
          if (canGo(cars, i, pos(cars[i]) + d)) continue;
          await buttons.nth(i).click();
          const horiz = cars[i].horizontal;
          await page.getByRole('button', { name: horiz ? (d < 0 ? 'Ліворуч' : 'Праворуч') : (d < 0 ? 'Вгору' : 'Вниз'), exact: true }).click();
          await expect(page.getByText('Туди не проїхати — зайнято')).toBeVisible();
          wrongChecked = true;
          break;
        }
      }
      for (const [k, [i, d]] of moves!.entries()) {
        await buttons.nth(i).click();
        const horiz = cars[i].horizontal;
        await page.getByRole('button', { name: horiz ? (d < 0 ? 'Ліворуч' : 'Праворуч') : (d < 0 ? 'Вгору' : 'Вниз'), exact: true }).click();
        cars[i] = at(cars[i], pos(cars[i]) + d);
        if (!shot && k === 0) { await midShot(page, 'traffic-' + cl, info.project.name); shot = true; }
      }
      await expect(page.getByText('Виїхала! ⭐')).toBeVisible();
      if (r < rounds - 1) await expect(page.getByText('Торкнись машини')).toBeVisible({ timeout: 8000 });
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('traffic-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
