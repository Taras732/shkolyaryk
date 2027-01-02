import { asChild, expect, test, type ClassLevel } from './app';
import { progress } from './solve/helpers';

// Контракт аналітики: бот грає 5 різних ігор з різних груп до фіналу; заглушка відправника
// збирає події. Перевіряємо: є game_start, ≥1 task_answer, game_finish, поля заповнені,
// немає імені дитини й пошти.
const GAMES: [string, ClassLevel][] = [
  ['counting', 'preschool'],
  ['number-line', 'grade1'],
  ['mult-meaning', 'grade2'],
  ['world-flags', 'grade3'],
  ['ua-symbols', 'grade4'],
];

test.describe.configure({ timeout: 90_000 });

for (const [id, cl] of GAMES) {
  test(`події гри: ${id}, ${cl}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'достатньо телефону');
    await asChild(page, cl);
    await page.addInitScript(() => {
      const w = window as unknown as { __rows: unknown[]; __SHK_ANALYTICS__: unknown };
      w.__rows = [];
      w.__SHK_ANALYTICS__ = { send: async (rows: unknown[]) => { w.__rows.push(...rows); } };
    });
    await page.goto(`/game/${id}`);
    await expect(page.getByRole('button').nth(1)).toBeVisible();

    const finish = page.getByRole('button', { name: /^(Ще раз|Зіграти ще раз)/ });
    const btns = page.locator('button:visible:not([disabled]), [role="button"]:visible');
    const until = Date.now() + 70_000;
    let k = 0, last = await progress(page);
    while (Date.now() < until && !(await finish.isVisible())) {
      const list = await btns.evaluateAll((els) => els
        .map((e, i) => ({ i, label: e.getAttribute('aria-label') ?? '', title: e.getAttribute('title') ?? '' }))
        .filter((c) => !['Назад', 'Вийти'].includes(c.label) && !c.title.startsWith('Рівень') && !/Чому так|Зрозуміло|Карта екранів/.test(c.label)));
      if (!list.length) { await page.waitForTimeout(400); continue; }
      // DOM-клік: без очікування «стабільності» анімованих кнопок (інакше кожен клік по 2–3 с)
      await btns.nth(list[k % list.length].i).evaluate((el) => (el as HTMLElement).click()).catch(() => undefined);
      const why = page.getByRole('button', { name: 'Зрозуміло →' });
      if (await why.isVisible().catch(() => false)) await why.click().catch(() => undefined);
      await page.waitForTimeout(1200);
      let now = await progress(page);
      // Помилка: підсвітка до 2,3 с, у цей час клік ігнорується — чекаємо, щоб не «спалити» правильну кнопку.
      if (now === last) { await page.waitForTimeout(1300); now = await progress(page); }
      if (now !== last) { last = now; k = 0; } else k++;
    }
    await expect(finish).toBeVisible();

    await expect.poll(() => page.evaluate(() => (window as unknown as { __rows: { event_name: string }[] }).__rows.some((r) => r.event_name === 'game_finish'))).toBe(true);
    const rows = await page.evaluate(() => (window as unknown as { __rows: Record<string, unknown>[] }).__rows);
    const names = rows.map((r) => r.event_name);
    expect(names).toContain('app_open');
    expect(names).toContain('game_start');
    expect(names.filter((n) => n === 'task_answer').length).toBeGreaterThanOrEqual(1);
    expect(names).toContain('game_finish');
    expect(names).not.toContain('game_abandon');
    expect(new Set(rows.map((r) => r.id)).size, 'id подій унікальні').toBe(rows.length);

    for (const r of rows) {
      expect(r.user_id).toBeTruthy();
      expect(r.created_at).toBeTruthy();
      expect(r.metadata).toBeTruthy();
    }
    const get = (n: string) => rows.find((r) => r.event_name === n)!.metadata as Record<string, unknown>;
    expect(get('game_start')).toMatchObject({ gameId: id });
    expect(get('task_answer')).toMatchObject({ gameId: id, task: expect.any(Number), correct: expect.any(Boolean), ms: expect.any(Number), attempt: expect.any(Number) });
    expect(get('game_finish')).toMatchObject({ gameId: id, stars: expect.any(Number), tasks: expect.any(Number), durationMs: expect.any(Number) });
    const start = rows.find((r) => r.event_name === 'game_start')!;
    expect(start.child_profile_id).toBe('e2e-child');

    const dump = JSON.stringify(rows);
    expect(dump, 'ім’я дитини в подіях').not.toContain('Тест');
    expect(dump, 'пошта в подіях').not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  });
}
