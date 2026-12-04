import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { asChild, expect, test, type ClassLevel } from './app';

// Проходження ігор до екрана фінішу. Не входить у `npm run check` (довго):
//   PLAY_CLASS=preschool npx playwright test e2e/playthrough.spec.ts
// Грає лише ігри класу PLAY_CLASS, яких немає в попередніх класах (список із реєстру).
// «Бот» тисне кнопки по черзі; клік, після якого морквинка не додалась, рахується неправильною відповіддю.

const ORDER: ClassLevel[] = ['preschool', 'grade1', 'grade2', 'grade3', 'grade4'];
const CLASS = process.env.PLAY_CLASS as ClassLevel | undefined;
const LIST: [string, ClassLevel][] = JSON.parse(
  readFileSync(new URL('./games.generated.json', import.meta.url), 'utf8'),
);
const earlier = new Set(
  LIST.filter(([, cl]) => CLASS && ORDER.indexOf(cl) < ORDER.indexOf(CLASS)).map(([id]) => id),
);
const ONLY = process.env.PLAY_ONLY ? new RegExp(`^(${process.env.PLAY_ONLY})$`) : null; // повторний запуск окремих ігор
const GAMES = CLASS
  ? LIST.filter(([id, cl]) => cl === CLASS && !earlier.has(id) && (!ONLY || ONLY.test(id)))
  : [];
const OUT = new URL('../test-results/playthrough.jsonl', import.meta.url);
const SHOTS = new URL('../docs/night/shots/', import.meta.url);

test.describe.configure({ timeout: 120_000 });
test.skip(!CLASS, 'задайте PLAY_CLASS');

for (const [id, cl] of GAMES) {
  test(`пройти гру: ${id}, ${cl}`, async ({ page }, info) => {
    await asChild(page, cl);
    await page.goto(`/game/${id}`);
    await expect(page.getByRole('button').nth(1)).toBeVisible();

    const finish = page.getByRole('button', { name: /^(Ще раз|Зіграти ще раз)/ });
    const carrots = () =>
      page.evaluate(() => [...document.querySelectorAll('span')]
        .filter((s) => s.textContent === '🥕' && getComputedStyle(s).opacity === '1').length);
    const candidates = () =>
      page.locator('button:visible:not([disabled]), [role="button"]:visible').filter({
        hasNot: page.locator('[aria-label="Назад"]'),
      }).evaluateAll((els) => els
        .map((e, i) => ({ i, label: e.getAttribute('aria-label') ?? '', title: e.getAttribute('title') ?? '', w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }))
        .filter((c) => c.label !== 'Назад' && !c.title.startsWith('Рівень') && !/Чому так|Зрозуміло|Карта екранів/.test(c.label)));

    let clicks = 0, wrong = 0, k = 0, minSide = 999, last = await carrots();
    let done = false;
    while (clicks < 150 && !done) {
      if (await finish.isVisible()) { done = true; break; }
      const list = await candidates();
      if (!list.length) break;
      const c = list[k % list.length];
      const all = page.locator('button:visible:not([disabled]), [role="button"]:visible');
      const el = all.nth(c.i);
      // «Чому так?» і «Зрозуміло» тут не потрібні: чекаємо, поки підсвітка зникне
      await el.click({ timeout: 3000, trial: false }).catch(() => undefined);
      clicks++;
      minSide = Math.min(minSide, c.w, c.h);
      await page.waitForTimeout(1000);
      const why = page.getByRole('button', { name: 'Зрозуміло →' });
      if (await why.isVisible().catch(() => false)) await why.click().catch(() => undefined);
      await page.waitForTimeout(1300);
      if (await finish.isVisible()) { done = true; break; }
      const now = await carrots();
      if (now > last) { last = now; k = 0; } else { wrong++; k++; }
    }

    mkdirSync(new URL('.', SHOTS), { recursive: true });
    mkdirSync(new URL('.', OUT), { recursive: true });
    await page.screenshot({ path: new URL(`${id}-${info.project.name}.png`, SHOTS).pathname });
    appendFileSync(OUT, JSON.stringify({ id, cl, width: info.project.name, done, clicks, wrong, minSide }) + '\n');
    expect(done, 'гра не дійшла до екрана фінішу').toBe(true);
  });
}
