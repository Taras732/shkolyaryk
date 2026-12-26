import type { Page } from '@playwright/test';

/** Провести пальцем через точки: справжні дотики (CDP), а не миша, щоб ловити прокрутку й touch-action. */
export async function swipe(page: Page, points: { x: number; y: number }[], stepsPerLeg = 6) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await send('touchStart', points[0]);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    for (let k = 1; k <= stepsPerLeg; k++) {
      await send('touchMove', { x: a.x + ((b.x - a.x) * k) / stepsPerLeg, y: a.y + ((b.y - a.y) * k) / stepsPerLeg });
      await page.waitForTimeout(16);
    }
  }
  await send('touchEnd');
  await cdp.detach();
}
