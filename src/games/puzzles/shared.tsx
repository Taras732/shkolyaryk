import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Difficulty, LevelData, Round } from '../types';
import { BOARD_DONE } from '../types';
import { useInstruction } from '../shared/instructions';

/**
 * Спільне для ігор-головоломок: одне поле на рівень, гра сама вирішує, коли
 * розвʼязано. «Помилок» тут майже немає — це пошук способу, а не тест;
 * помилкою рахується лише явна хибна перевірка («Готово», а не порівну).
 */
export type Answer = typeof BOARD_DONE;

export function boardLevel<P>(difficulty: Difficulty, payload: P, id = 'board', rounds = 1): LevelData<P, Answer> {
  const round: Round<P, Answer> = { id, payload, answer: BOARD_DONE };
  return { difficulty, rounds: Array.from({ length: rounds }, () => round) };
}

/** Коли задачу розвʼязано — коротка пауза на радість, потім фініш. */
export function useFinish(done: boolean, onAnswer: (a: Answer) => void, delay = 1400) {
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => onAnswer(BOARD_DONE), delay);
    return () => window.clearTimeout(t);
  }, [done, onAnswer, delay]);
}

export function Task({ text, sub, done, doneText }: { text: ReactNode; sub?: ReactNode; done?: boolean; doneText?: string }) {
  const say = useInstruction(done ? undefined : text);
  return (
    <div className="g-card" style={{ marginBottom: 12 }} onClick={() => say?.()}>
      <div style={{ fontSize: 17, fontWeight: 900, color: done ? 'var(--c-ok-ink)' : 'var(--c-ink)' }}>{done ? doneText ?? 'Готово! 🎉' : text}</div>
      {sub && <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--c-mut)', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/** Що оболонка гри дає допомозі «Не виходить?»: місце під полем і дії, якими вона вже вміє керувати. */
export interface PuzzleHelp {
  slot: HTMLElement | null;
  /** Рівень нижче; на першому рівні немає. */
  onEasier?: () => void;
  /** Вийти до ігор: без зірок і без помилки. */
  onOther: () => void;
  /** Підказку взято: подія `hint_used`, зірок не зменшує. */
  onHint: () => void;
}
export const PuzzleHelpCtx = createContext<PuzzleHelp | null>(null);

/** Стільки без фінішу — і зʼявляється «Не виходить?». */
export const STUCK_MS = 45_000;
/** Ходів удвічі більше, ніж треба. Скільки треба — відомо не в кожній грі. */
export const tooManyMoves = (moves: number, need?: number) => !!need && moves >= need * 2;
/** Стільки щойно відкриті кнопки не реагують: другий дотик до «Не виходить?» не має скинути поле. */
const DOUBLE_TAP_MS = 700;

/** Після виходу під тим самим пальцем уже меню («Батькам»): другий дотик до «Інша гра» не має його відкрити. */
function ignoreTaps(ms: number) {
  const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
  window.addEventListener('click', stop, true);
  window.setTimeout(() => window.removeEventListener('click', stop, true), ms);
}

interface StuckHelpViewProps {
  /** false — місце вже зайняте, але порожнє: поле не стрибне, коли кнопка зʼявиться. */
  shown: boolean;
  open: boolean;
  ready?: boolean;
  onOpen?: () => void;
  onHint?: () => void;
  onEasier?: () => void;
  onOther?: () => void;
}

/** Один рядок: або «Не виходить?», або те, що можна зробити. */
export function StuckHelpView({ shown, open, ready = true, onOpen, onHint, onEasier, onOther }: StuckHelpViewProps) {
  const btn = { flex: 1, width: 'auto', padding: '6px 4px', fontSize: 'clamp(15px, 2.6vw, 19px)', whiteSpace: 'nowrap' } as const;
  const option = (text: string, look: string, act?: () => void) =>
    act && <button type="button" className={`g-btn ${look}`} style={btn} disabled={!ready} onClick={act}>{text}</button>;
  return (
    <div role="group" aria-label="Допомога" style={{ display: 'flex', gap: 8, paddingBottom: 5, visibility: shown ? 'visible' : 'hidden' }}>
      {open ? (
        <>
          {option('💡 Підказка', 'soft', onHint)}
          {option('🌱 Простіше', 'ghost', onEasier)}
          {option('🎲 Інша гра', 'ghost', onOther)}
        </>
      ) : (
        <button type="button" className="g-btn soft" style={btn} onClick={onOpen}>Не виходить?</button>
      )}
    </div>
  );
}

/**
 * Вихід із глухого кута. Гра каже, чи розвʼязано, скільки зроблено ходів і за скільки можна,
 * а як уміє — ще й показує наступний хід (`onHint`). Решту робить оболонка.
 */
export function StuckHelp({ done, moves = 0, need, onHint }: { done: boolean; moves?: number; need?: number; onHint?: () => void }) {
  const help = useContext(PuzzleHelpCtx);
  const ref = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setStuck(true), STUCK_MS);
    return () => window.clearTimeout(t);
  }, []);
  // раз зʼявившись, кнопка лишається: «Почати спочатку» обнуляє ходи, але дитині й далі важко
  const many = tooManyMoves(moves, need);
  useEffect(() => { if (many) setStuck(true); }, [many]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setReady(true), DOUBLE_TAP_MS);
    // дитина повернулась до поля — рядок згортається сам, окремий хрестик не потрібен
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', away);
      setReady(false);
    };
  }, [open]);

  if (!help?.slot) return null;
  return createPortal(
    <div ref={ref}>
      <StuckHelpView
        shown={stuck && !done}
        open={open}
        ready={ready}
        onOpen={() => setOpen(true)}
        onHint={onHint && (() => { setOpen(false); help.onHint(); onHint(); })}
        onEasier={help.onEasier}
        onOther={() => { ignoreTaps(DOUBLE_TAP_MS); help.onOther(); }}
      />
    </div>,
    help.slot,
  );
}

/** «Підказка»: палець, що показує, куди торкнутись. `bottom` — відступ від низу кнопки, у якій він лежить. */
export const TipFinger = ({ bottom, size, down }: { bottom: number | string; size: number | string; down: boolean }) => (
  <span aria-hidden className="tip-finger" style={{ bottom, fontSize: size }}>{down ? '👇' : '👆'}</span>
);

export const pickOne = <T,>(arr: readonly T[], rng: () => number = Math.random): T => arr[Math.floor(rng() * arr.length)];

export function shuffleWith<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
