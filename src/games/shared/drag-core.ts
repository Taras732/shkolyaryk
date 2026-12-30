/** Спільна логіка перетягування: поріг руху й пошук місця скидання. Без React — тестується окремо. */

export const DRAG_THRESHOLD = 8;

export interface Pt { x: number; y: number }

/** Рух від точки торкання вважається перетягуванням, а не дотиком, лише після порогу. */
export function isDrag(from: Pt, to: Pt): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) > DRAG_THRESHOLD;
}

/** Значення data-drop найближчого предка (або самого елемента), де можна скинути; null — мимо. */
export function dropValue(el: Element | null | undefined): string | null {
  const host = el?.closest?.('[data-drop]');
  return host ? host.getAttribute('data-drop') : null;
}

/** Перший елемент із місцем скидання серед усіх, що лежать під точкою (привид перетягування пропускаємо). */
export function dropAt(stack: Element[]): string | null {
  for (const el of stack) {
    const v = dropValue(el);
    if (v !== null) return v;
  }
  return null;
}

/** Стан руху без живого елемента (предмет зник посеред руху): pointerup йому вже не прийде, такий стан не тримаємо. */
export function isOrphaned(active: { el: { isConnected: boolean } } | null): boolean {
  return active !== null && !active.el.isConnected;
}
