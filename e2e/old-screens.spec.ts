import { asChild, expectNoSideScroll, test } from './app';

// Старі екрани: без горизонтального прокручування, знімки на обох ширинах.
// SHOT_SUFFIX=before дає знімки «було», типово — «стало».
const SUFFIX = process.env.SHOT_SUFFIX ?? 'after';
const ROUTES = ['after-school', 'day', 'homework', 'placement', 'parents', 'parent', 'family'];

for (const r of ROUTES) {
  test(`старий екран /${r}: без бокового скролу`, async ({ page }, info) => {
    await asChild(page, 'grade2');
    await page.goto(`/${r}`);
    await page.waitForTimeout(600);
    await expectNoSideScroll(page);
    await page.screenshot({ path: `docs/night/shots/old-${r}-${info.project.name}-${SUFFIX}.png`, fullPage: true });
  });
}
