import { useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { dropAt, isDrag, isOrphaned, type Pt } from './drag-core';

/**
 * Перетягування пальцем. Дотик без руху лишається звичайним кліком (запасний спосіб),
 * тож кнопки з onClick працюють як раніше. Місця скидання позначають `data-drop="значення"`.
 */
export function useDrag(onDrop: (payload: string, zone: string | null) => void) {
  const [ghost, setGhost] = useState<{ pos: Pt; node: ReactNode } | null>(null);
  const st = useRef<{ id: number; from: Pt; moved: boolean; el: Element } | null>(null);
  const swallow = useRef(false);

  /** payload — що несемо; node — що малювати під пальцем. */
  const drag = (payload: string, node: ReactNode, disabled = false) => ({
    style: { touchAction: disabled ? undefined : 'none', userSelect: 'none' } as CSSProperties,
    onPointerDown: (e: RPointerEvent<HTMLElement>) => {
      if (isOrphaned(st.current)) { st.current = null; setGhost(null); } // предмет зник посеред попереднього руху
      if (disabled || st.current || (e.pointerType === 'mouse' && e.button !== 0)) return; // другий палець не перебиває перший
      const id = e.pointerId;
      st.current = { id, from: { x: e.clientX, y: e.clientY }, moved: false, el: e.currentTarget };
      // якщо предмет розмонтують, pointerup на нього не прийде: слухаємо вікно й відпускаємо стан самі
      const release = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
        if (st.current?.id === id) { st.current = null; setGhost(null); }
      };
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* без захоплення теж працює */ }
    },
    onPointerMove: (e: RPointerEvent<HTMLElement>) => {
      const s = st.current;
      if (!s || s.id !== e.pointerId) return;
      const p = { x: e.clientX, y: e.clientY };
      if (!s.moved && !isDrag(s.from, p)) return;
      s.moved = true;
      setGhost({ pos: p, node });
    },
    onPointerUp: (e: RPointerEvent<HTMLElement>) => {
      const s = st.current;
      if (!s || s.id !== e.pointerId) return;
      st.current = null;
      setGhost(null);
      if (!s.moved) return;
      swallow.current = true; // клік після скидання не рахуємо
      window.setTimeout(() => { swallow.current = false; }, 0);
      onDrop(payload, dropAt(document.elementsFromPoint(e.clientX, e.clientY)));
    },
    onPointerCancel: () => { st.current = null; setGhost(null); },
    // елемент зник посеред руху (гиря повернулась у лоток з новим завданням) — pointerup сюди вже не прийде
    onLostPointerCapture: (e: RPointerEvent<HTMLElement>) => {
      if (st.current?.id !== e.pointerId) return;
      st.current = null;
      setGhost(null);
    },
    onClickCapture: (e: { stopPropagation: () => void }) => { if (swallow.current) e.stopPropagation(); },
  });

  // у body, а не в грі: поле гри може мати zoom (index.css), і тоді left/top множились би, привид тікав від пальця
  const ghostEl = ghost ? createPortal(
    <div aria-hidden style={{ position: 'fixed', left: ghost.pos.x, top: ghost.pos.y, transform: 'translate(-50%,-60%)', pointerEvents: 'none', zIndex: 1000, opacity: 0.92 }}>
      {ghost.node}
    </div>,
    document.body,
  ) : null;

  return { drag, ghostEl };
}
