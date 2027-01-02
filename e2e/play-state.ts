import type { Page } from '@playwright/test';

interface State { round: number; total: number; answerState: string; answer: string; board: boolean; buttons: { i: number; key: string; text: string }[] }

/** Стан раунду з дерева React: чи прийнято відповідь, видно одразу, а не за морквинками. */
async function read(page: Page): Promise<State | null> {
  return page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const root = document.getElementById('root') as any;
    const key = root && Object.keys(root).find((k) => k.startsWith('__reactContainer$'));
    if (!key) return null;
    const stack: any[] = [root[key].stateNode?.current ?? root[key]];
    let props: any = null;
    while (stack.length && !props) {
      const f = stack.pop();
      if (!f) continue;
      const p = f.memoizedProps;
      if (p && p.round && typeof p.onAnswer === 'function' && 'roundIndex' in p) props = p;
      else { stack.push(f.sibling, f.child); }
    }
    if (!props) return null;
    /* eslint-enable @typescript-eslint/no-explicit-any */
    const buttons = [...document.querySelectorAll<HTMLElement>('.kids[data-game] button, .kids[data-game] [role="button"]')]
      .map((e, i) => ({ e, i }))
      .filter(({ e }) => {
        const label = e.getAttribute('aria-label') ?? '';
        const r = e.getBoundingClientRect();
        return r.width > 0 && !(e as HTMLButtonElement).disabled && !(e.title ?? '').startsWith('Рівень')
          && !/^(Назад|Вийти|Чому так|Карта екранів)/.test(label) && !/Почати спочатку|Не виходить|Простіше|Інша гра|Послухати|^🔊$/.test(e.innerText + label);
      })
      .map(({ e, i }) => {
        const text = (e.innerText || e.getAttribute('aria-label') || '').trim();
        return { i, text, key: `${i}:${text}` };
      });
    return {
      round: props.roundIndex, total: props.totalRounds, answerState: props.answerState,
      answer: typeof props.round.answer === 'object' ? JSON.stringify(props.round.answer) : String(props.round.answer),
      board: props.round.answer === '__board_done__', buttons,
    };
  });
}

/** Номер поточного раунду: завдання може випасти таким самим, а номер — ні. */
export const roundOf = async (page: Page) => (await read(page))?.round ?? -1;

/** Завдання поточного раунду (payload): для розв'язувачів, яким екран показує його не весь (звук, памʼять). */
export async function payloadOf<T>(page: Page): Promise<T> {
  return page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const root = document.getElementById('root') as any;
    const stack: any[] = [root[Object.keys(root).find((k) => k.startsWith('__reactContainer$'))!].stateNode.current];
    while (stack.length) {
      const f = stack.pop();
      if (!f) continue;
      const p = f.memoizedProps;
      if (p && p.round && typeof p.onAnswer === 'function' && 'roundIndex' in p) return p.round.payload;
      stack.push(f.sibling, f.child);
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */
    throw new Error('гри на екрані немає');
  });
}

/** Кнопки гри, які хоч частково за краєм екрана по ширині й не сховані прокруткою. */
const outside = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.kids[data-game] button')]
  .filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1);
  })
  .map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 24)));

/** Обрізане: текст чи малюнок завдання вилазить за картку, кнопку, сцену або екран. Саме так ховались числа на телефоні. */
export const cut = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  const leaves = [...document.querySelectorAll<HTMLElement>('.kids[data-game] .g-body *')]
    .filter((e) => !e.parentElement?.closest('svg') && !/^(💧|🍂|❄️)$/.test(e.textContent ?? '') && !e.closest('.pk-anim, [aria-hidden="true"] *') && (e.matches('img, svg') || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())));
  for (const e of leaves) {
    const range = document.createRange();
    range.selectNodeContents(e);
    const r = e.matches('img, svg') ? e.getBoundingClientRect() : range.getBoundingClientRect();
    if (!r.width || getComputedStyle(e).visibility === 'hidden') continue;
    const slack = 3;
    let bad = r.left < -slack || r.right > window.innerWidth + slack;
    for (let p = e.parentElement; p && !p.classList.contains('g-body') && !bad; p = p.parentElement) {
      const c = getComputedStyle(p), b = p.getBoundingClientRect();
      if (p.matches('.pk-card, button') || c.overflowX === 'hidden') bad = r.left < b.left - slack || r.right > b.right + slack;
      if (!bad && c.overflowY === 'hidden') bad = r.top < b.top - slack || r.bottom > b.bottom + slack;
    }
    if (bad) out.push((e.textContent?.trim() || e.getAttribute('src') || e.tagName).slice(0, 30));
  }
  return [...new Set(out)];
});

/** Грає відкритий рівень до фінішу: спершу кнопка з текстом відповіді, далі решта по черзі. */
export async function playLevel(page: Page, ms: number, onStart: () => Promise<void>) {
  const until = Date.now() + ms;
  const finish = page.getByRole('button', { name: /^(Ще раз|Зіграти ще раз)/ });
  const all = page.locator('.kids[data-game] button, .kids[data-game] [role="button"]');
  const r = { done: false, clicks: 0, wrong: 0, round: 0, total: 0, outside: [] as string[], cut: [] as string[], error: '' };
  let tried = new Set<string>(), at = -1, started = false, idle = 0, lastSight = '';
  try {
    while (Date.now() < until) {
      if (await finish.isVisible()) { r.done = true; break; }
      const s = await read(page);
      if (!s) { await page.waitForTimeout(150); continue; }
      r.total = s.total;
      if (!started) { started = true; await page.waitForTimeout(700); await onStart(); r.outside = await outside(page); continue; }
      if (s.round !== at) {
        at = s.round; r.round = at; tried = new Set();
        await page.waitForTimeout(350); // нове завдання вʼїжджає
        r.cut = [...new Set([...r.cut, ...await cut(page)])];
      }
      if (s.answerState !== 'idle') { await page.waitForTimeout(120); continue; }
      if (!s.buttons.length) { if (++idle > 60) break; await page.waitForTimeout(200); continue; }
      idle = 0;
      // цифрова клавіатура: набрати відповідь і «Перевірити»
      const check = page.getByRole('button', { name: 'Перевірити' }); // поки нічого не набрано, вона вимкнена
      const keys = [...s.answer].map((d) => s.buttons.find((b) => b.text === d));
      if (/^\d+$/.test(s.answer) && keys.every(Boolean) && !tried.has('keypad') && await check.isVisible()) {
        tried.add('keypad');
        for (const k of keys) await all.nth(k!.i).click({ timeout: 1500 }).catch(() => undefined);
        await check.click({ timeout: 1500 }).catch(() => undefined);
        r.clicks++;
        await page.waitForTimeout(200);
        continue;
      }
      const sight = s.buttons.map((b) => b.key).join('|');
      if (sight !== lastSight) { lastSight = sight; if (s.buttons.every((b) => tried.has(b.key))) tried = new Set(); }
      const fresh = s.buttons.filter((b) => !tried.has(b.key));
      if (!fresh.length) { tried = new Set(); continue; }
      const c = fresh.find((b) => b.text === s.answer) ?? fresh[0];
      tried.add(c.key);
      if (!(await all.nth(c.i).click({ timeout: 1500 }).then(() => true, () => false))) continue;
      r.clicks++;
      await page.waitForTimeout(200);
      const now = await read(page);
      if (now?.answerState === 'incorrect') r.wrong++;
    }
  } catch (e) {
    r.error = e instanceof Error ? e.message.split('\n')[0] : String(e);
  }
  return r;
}
