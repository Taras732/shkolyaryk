import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { asChild, expect, test, type ClassLevel } from './app';
import { playLevel } from './play-state';

// Проходження ігор до екрана фінішу. Не входить у `npm run check` (довго):
//   PLAY_CLASS=preschool npm run e2e:play   (окремі ігри: PLAY_ONLY='id1|id2')
//   PLAY_LEVEL=2 — рівень складності (перемикач на localhost). Тоді бот дивиться не на морквинки, а на
//   стан раунду в самій грі (e2e/play-state.ts): швидше й без хибних «не встиг». PLAY_ALL=1 — усі ігри класу,
//   разом із тими, що вже були в молодших;
//   PLAY_SKIP='id1|id2' — пропустити.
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
const LEVEL = Number(process.env.PLAY_LEVEL) || 0;
const ONLY = process.env.PLAY_ONLY ? new RegExp(`^(${process.env.PLAY_ONLY})$`) : null; // повторний запуск окремих ігор
const SKIP = process.env.PLAY_SKIP ? new RegExp(`^(${process.env.PLAY_SKIP})$`) : null;
const GAMES = CLASS
  ? LIST.filter(([id, cl]) => cl === CLASS && (process.env.PLAY_ALL || !earlier.has(id)) && (!ONLY || ONLY.test(id)) && !SKIP?.test(id))
  : [];
const OUT = new URL('../test-results/playthrough.jsonl', import.meta.url);
const SHOTS = new URL('../docs/night/shots/', import.meta.url);

test.describe.configure({ timeout: 120_000 });
test.skip(!CLASS, 'задайте PLAY_CLASS');

if (!LEVEL) for (const [id, cl] of GAMES) {
  test(`пройти гру: ${id}, ${cl}`, async ({ page }, info) => {
    // Ліміт за часом, а не за кліками; рахуємо від самого початку, щоб знімок і рядок звіту
    // встигли записатися (у finally) до таймауту тесту, навіть якщо гра не відкрилась.
    const until = Date.now() + 95_000;
    let clicks = 0, wrong = 0, minSide = 999, done = false, error = '';
    try {
      await asChild(page, cl);
      await page.goto(`/game/${id}`);
      await expect(page.getByRole('button').nth(1)).toBeVisible();

      const finish = page.getByRole('button', { name: /^(Ще раз|Зіграти ще раз)/ });
      const carrots = () =>
        page.evaluate(() => [...document.querySelectorAll('span')]
          .filter((s) => s.textContent === '🥕' && getComputedStyle(s).opacity === '1').length);
      // Один локатор і для списку, і для кліку: індекс c.i вказує на ту саму кнопку.
      const btns = page.locator('button:visible:not([disabled]), [role="button"]:visible');
      const candidates = () =>
        btns.evaluateAll((els) => els
          .map((e, i) => ({ i, label: e.getAttribute('aria-label') ?? '', title: e.getAttribute('title') ?? '', w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }))
          .filter((c) => !['Назад', 'Вийти'].includes(c.label) && !c.title.startsWith('Рівень') && !/Чому так|Зрозуміло|Карта екранів/.test(c.label)));

      let k = 0, last = await carrots(), idle = 0;
      while (Date.now() < until && !done) {
        if (await finish.isVisible()) { done = true; break; }
        const list = await candidates();
        // Під час підсвітки відповіді кнопки бувають вимкнені: чекаємо до 5 с, а не здаємось одразу.
        if (!list.length) { if (++idle > 10) break; await page.waitForTimeout(500); continue; }
        idle = 0;
        const c = list[k % list.length];
        const clicked = await btns.nth(c.i).click({ timeout: 3000 }).then(() => true, () => false);
        if (!clicked) { k++; continue; }
        clicks++;
        minSide = Math.min(minSide, c.w, c.h);
        await page.waitForTimeout(1000);
        // «Чому так?» бот не відкриває; якщо пояснення з'явилось само, закриваємо його.
        const why = page.getByRole('button', { name: 'Зрозуміло →' });
        if (await why.isVisible().catch(() => false)) await why.click().catch(() => undefined);
        await page.waitForTimeout(1300);
        if (await finish.isVisible()) { done = true; break; }
        const now = await carrots();
        if (now > last) { last = now; k = 0; } else { wrong++; k++; }
      }
    } catch (e) {
      error = e instanceof Error ? e.message.split('\n')[0] : String(e);
    } finally {
      mkdirSync(new URL('.', SHOTS), { recursive: true });
      mkdirSync(new URL('.', OUT), { recursive: true });
      await page.screenshot({ path: new URL(`${id}-${info.project.name}.png`, SHOTS).pathname }).catch(() => undefined);
      const textLen = await page.evaluate(() => document.body.innerText.trim().length).catch(() => -1);
      appendFileSync(OUT, JSON.stringify({ id, cl, width: info.project.name, done, clicks, wrong, minSide, textLen, error }) + '\n');
    }
    expect(error, 'бот упав посеред гри').toBe('');
    expect(done, 'гра не дійшла до екрана фінішу').toBe(true);
  });
}

if (LEVEL) for (const [id, cl] of GAMES) {
  test(`пройти гру: ${id}, ${cl}, рівень ${LEVEL}`, async ({ page }, info) => {
    const name = `${id}-${cl}-L${LEVEL}-${info.project.name}.png`;
    const shots = new URL('../test-results-play/', import.meta.url);
    mkdirSync(shots, { recursive: true });
    const shot = (kind: 'start' | 'end') => page.screenshot({ path: new URL(`${kind}-${name}`, shots).pathname }).then(() => undefined, () => undefined);
    await asChild(page, cl);
    await page.goto(`/game/${id}`);
    await expect(page.getByRole('button').nth(1)).toBeVisible();
    const button = page.getByTitle(`Рівень ${LEVEL}`);
    const hasLevel = (await button.count()) > 0;
    let r = { done: false, clicks: 0, wrong: 0, round: 0, total: 0, outside: [] as string[], cut: [] as string[], error: '' };
    if (hasLevel) {
      await button.click();
      r = await playLevel(page, 95_000, () => shot('start'));
    }
    await shot('end');
    appendFileSync(new URL('play.jsonl', shots), JSON.stringify({ id, cl, level: LEVEL, width: info.project.name, hasLevel, ...r }) + '\n');
    test.skip(!hasLevel, 'такого рівня в грі немає');
    expect(r.error).toBe('');
    expect(r.outside, 'кнопки за краєм екрана').toEqual([]);
    expect(r.cut, 'завдання обрізане').toEqual([]);
    expect(r.done, `зупинився на завданні ${r.round + 1} з ${r.total}`).toBe(true);
  });
}
