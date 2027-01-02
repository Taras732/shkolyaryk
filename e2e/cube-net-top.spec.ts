import { asChild, expect, test } from './app';

// Ніч 5: у «Склади куб» на телефоні перший рядок питання ховався під верхньою панеллю:
// після «Спробувати» поле гри лишалось прокрученим.
test('cube-net: питання не під верхньою панеллю', async ({ page }, info) => {
  await asChild(page, 'grade3');
  await page.goto('/game/cube-net');
  await page.getByRole('button', { name: /Спробувати/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `docs/night/shots/cube-net-question-${info.project.name}-after.png` });
  const r = await page.evaluate(() => {
    const body = document.querySelector('.g-body') as HTMLElement;
    return { scrollTop: body.scrollTop, top: body.getBoundingClientRect().top, first: body.children[0].getBoundingClientRect().top };
  });
  expect(r.scrollTop, 'поле гри не прокручене').toBe(0);
  expect(r.first, 'питання нижче верху поля').toBeGreaterThanOrEqual(r.top - 0.5);
});
