import { expect, test } from '../app';
import type { ClassLevel } from '../app';
import { expectWrongNotCounted, finishButton, midShot, note, openGame, progress } from './helpers';

/** «h:mm» → хвилини від 12:00 (12 → 0). */
const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return (h % 12) * 60 + m; };

for (const cl of ['preschool', 'grade1'] as ClassLevel[]) {
  test(`clock-set (${cl}): рівень 1 до фінішу`, async ({ page }, info) => {
    await openGame(page, cl, 'clock-set');
    const clock = page.getByRole('img', { name: /^Годинник показує/ });
    const shown = async () => toMin((await clock.getAttribute('aria-label'))!.replace('Годинник показує ', ''));
    const hasMinutes = cl !== 'preschool';
    let wrongChecked = false, shot = false;
    for (let i = 0; i < 4; i++) {
      const target = toMin(await page.locator('span[style*="font-size: 46px"]').innerText());
      if (!wrongChecked) {
        // «Готово» зі стартовим часом: стартовий час завжди інший за потрібний
        expect(await shown()).not.toBe(target);
        await expectWrongNotCounted(page, () => page.getByRole('button', { name: 'Готово' }).click());
        wrongChecked = true;
      }
      // спершу хвилини (вони можуть зсунути годину), потім години
      if (hasMinutes) {
        for (let k = 0; k < 12 && (await shown()) % 60 !== target % 60; k++) await page.getByRole('button', { name: 'Хвилини вперед' }).click();
      }
      for (let k = 0; k < 12 && (await shown()) !== target; k++) await page.getByRole('button', { name: 'Година вперед' }).click();
      expect(await shown()).toBe(target);
      if (!shot) { await midShot(page, 'clock-set-' + cl, info.project.name); shot = true; }
      const before = await progress(page);
      await page.getByRole('button', { name: 'Готово' }).click();
      if (i < 3) await expect.poll(() => progress(page), { timeout: 6000 }).not.toBe(before);
    }
    await expect(finishButton(page)).toBeVisible({ timeout: 8000 });
    note('clock-set-' + cl, info.project.name, { done: true, wrongChecked });
  });
}
