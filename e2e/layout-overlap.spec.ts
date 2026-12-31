import { asChild, expect, test } from './app';

// Ніч 2: у word-problems (grade1) після правильної дії й відкритої підказки зайчик закривав умову,
// а картка наїжджала на схему з цукерками.
for (const level of [1, 2, 3]) {
  test(`word-problems: умову не перекрито, рівень ${level}`, async ({ page }, info) => {
    await asChild(page, 'grade1');
    await page.goto('/game/word-problems');
    if (level !== 1) await page.locator(`button[title="Рівень ${level}"]`).click();
    const hint = page.locator('button:has-text("Підказка")');
    if (await hint.count()) await hint.click();
    // Крок «Яка тут дія?» є лише в задачах на одну дію (на рівні 3 бувають задачі на дві дії).
    const opButtons = page.locator('div:has-text("Яка тут дія?") + .g-choices button');
    const ops = await opButtons.count();
    for (let i = 0; i < ops; i++) {
      if (await page.locator('text=✓ Дія').count()) break;
      await opButtons.nth(i).click();
      await page.waitForTimeout(400);
    }
    if (level === 1) expect(ops, 'на рівні 1 є крок «Яка тут дія?»').toBeGreaterThan(0);
    if (ops) await expect(page.locator('text=✓ Дія'), 'правильну дію вибрано').toBeVisible();
    const text = page.locator('[data-testid="wp-text"]');
    await expect(text).toBeVisible();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: info.outputPath(`word-problems-L${level}.png`) });
    const r = await text.evaluate((el) => {
      const t = el.getBoundingClientRect();
      const card = el.parentElement!.getBoundingClientRect();
      const hit = (b: DOMRect) => b.left < t.right && b.right > t.left && b.top < t.bottom && b.bottom > t.top;
      const imgs = [...document.querySelectorAll('img')].filter((i) => hit(i.getBoundingClientRect()));
      const next = el.parentElement!.nextElementSibling?.getBoundingClientRect();
      return { imgs: imgs.length, outCard: t.bottom > card.bottom + 1 || t.top < card.top - 1, cardOverNext: next ? card.bottom > next.top + 1 : false };
    });
    expect(r.imgs, 'картинка (зайчик) поверх умови').toBe(0);
    expect(r.outCard, 'умова вийшла за картку').toBe(false);
    expect(r.cardOverNext, 'картка наїжджає на схему').toBe(false);
  });
}

// Ніч 2: у compare (preschool) за 5 предметів у купці крайній вилазив за килимок.
test('compare: 5 предметів лежать на килимку', async ({ page }, info) => {
  await asChild(page, 'preschool');
  await page.addInitScript(() => { Math.random = () => 0.8; }); // обидві купки по 5
  await page.goto('/game/compare');
  const rugs = page.locator('button:has(img[src*="/count/bunny"]) > div, button:has(img[src*="/count/bear"]) > div');
  await expect(rugs).toHaveCount(2);
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath('compare-5.png') });
  for (const rug of await rugs.all()) {
    const bad = await rug.evaluate((el) => {
      const b = el.getBoundingClientRect();
      const imgs = [...el.querySelectorAll('img')];
      return { n: imgs.length, out: imgs.filter((i) => { const r = i.getBoundingClientRect(); return r.left < b.left - 0.5 || r.right > b.right + 0.5; }).length };
    });
    expect(bad.n, 'предметів у купці').toBe(5);
    expect(bad.out, 'предметів за краєм килимка').toBe(0);
  }
});

// Ніч 5: у alpha-hyphen і column-arithmetic (2 клас) звірятко з кутка накладалось на картку з підказкою.
for (const id of ['alpha-hyphen', 'column-arithmetic']) {
  test(`${id}: звірятко не накладається на картку`, async ({ page }, info) => {
    await asChild(page, 'grade2');
    await page.goto(`/game/${id}`);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/night/shots/${id}-pet-${info.project.name}-after.png` });
    const { hits, cards, pets } = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.pk-card')].map((c) => c.getBoundingClientRect());
      const pets = [...document.querySelectorAll('img.pk-anim')];
      const hits = pets.filter((p) => {
        const b = p.getBoundingClientRect();
        return cards.some((c) => b.left < c.right && b.right > c.left && b.top < c.bottom && b.bottom > c.top);
      }).length;
      return { hits, cards: cards.length, pets: pets.length };
    });
    // Без цього перевірка порожня: на старому коді картка була, але накладання на першому екрані не траплялось (залежить від висоти екрана).
    expect(cards, 'картка є на екрані').toBeGreaterThan(0);
    expect(hits, 'звірят на картці').toBe(0);
    // Гра задає peek={false}: кутового звірятка в полі немає взагалі (старий код малював його в кутку сцени).
    expect(pets, 'кутових звірят у полі').toBe(0);
  });
}
