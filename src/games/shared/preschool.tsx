import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useInstruction } from './instructions';
import { usePet } from '@/pets/pets';

/**
 * Рамка гри дошкілля — концепт B2 «книжка-картинка» (рішення 09.10.2026, за референсами
 * Duolingo ABC / Khan Kids): кремове тло, бліда сцена місця з картинкою, зайчик визирає з кутка,
 * варіанти — білі кружечки з кольоровою буквою, прогрес — морквинки.
 * Ігри не переписуємо: PromptCard стає завданням + сценою, ChoiceGrid — кружечками,
 * коли гра грає всередині <PreschoolProvider>.
 */
/** Яскравий вигляд — усі класи (26.12, рішення Тараса: один вигляд для всіх). */
const LookCtx = createContext(false);
export const useKidsLook = () => useContext(LookCtx);
/** Зміст для наймолодших (дошкілля, 1 клас): ігри, що спрощують самі завдання, дивляться сюди. */
const PreschoolCtx = createContext(false);
export const usePreschool = () => useContext(PreschoolCtx);
/** Ігри-дошки (самі ведуть раунди) повідомляють шапці прогрес 0..5. */
const BoardProgressCtx = createContext<(filled: number) => void>(() => {});
/** Старші за дошкілля: варіанти бувають ширші за кулю, завдання — довші за екран. */
const SchoolCtx = createContext(false);
/** Друга помилка поспіль — показуємо правильну відповідь (драбина підказок). */
const RevealCtx = createContext(true);
export const useBoardProgress = () => useContext(BoardProgressCtx);
export function PreschoolProvider({ children, onBoardProgress, school = false, young = true, reveal = true }: { children: ReactNode; onBoardProgress?: (filled: number) => void; school?: boolean; young?: boolean; reveal?: boolean }) {
  return (
    <LookCtx.Provider value>
      <PreschoolCtx.Provider value={young}>
        <SchoolCtx.Provider value={school}>
          <RevealCtx.Provider value={reveal}>
            <BoardProgressCtx.Provider value={onBoardProgress ?? (() => {})}>{children}</BoardProgressCtx.Provider>
          </RevealCtx.Provider>
        </SchoolCtx.Provider>
      </PreschoolCtx.Provider>
    </LookCtx.Provider>
  );
}

/** Тло рамки — «сторінка книжки». */
export const SKY = '#FFF8EE';
/** Тінь-«підставка» під білими елементами, тон тла. */
const EDGE = '#F1E3CF';
const BIG = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;

/** Анімації рамки (підключається один раз на екран). Назва лишилась з першої версії. */
export function SkyScene() {
  return (
    <style>{`
      @keyframes pk-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
      @keyframes pk-pop { 0% { transform: scale(1) } 40% { transform: scale(1.18) } 100% { transform: scale(1.08) } }
      @keyframes pk-spark { from { transform: translate(0,0) scale(.6); opacity: 1 } to { transform: translate(var(--dx), var(--dy)) scale(1.1); opacity: 0 } }
      @keyframes pk-shake { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-8px) } 75% { transform: translateX(8px) } }
      @keyframes pk-peek { 0%,100% { transform: rotate(-12deg) translateY(0) } 50% { transform: rotate(-8deg) translateY(-6px) } }
      @media (prefers-reduced-motion: reduce) { .pk-anim { animation: none !important } }
    `}</style>
  );
}

/** Кнопка 🔊 — персиковий кружечок. */
function Speaker({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Послухати ще раз"
      style={{ flex: 'none', width: 60, height: 60, borderRadius: '50%', border: 0, background: '#FFE7CF', fontSize: 26, cursor: 'pointer' }}>
      🔊
    </button>
  );
}

/**
 * Завдання + сцена: біла бульбашка з 🔊, під нею бліда сцена місця на всю вільну висоту
 * з картинкою (children); зайчик визирає з кутка. Без картинки — зайчик по центру «слухає».
 */
export function TaskBubble({ text, onSay, children, sceneBg = '#FFE9D2', sceneTop, peek = true, tall = false }: { text: string; onSay?: () => void; children?: ReactNode; sceneBg?: string; sceneTop?: ReactNode; /** false — у сцені вже є свої герої, зайчик з кутка зайвий */ peek?: boolean; /** У сцені є кнопки гри: на низькому екрані вона росте й прокручується, а не ріже їх */ tall?: boolean }) {
  const pet = usePet(); // у кутку визирає друг дитини, не завжди зайчик
  const school = useContext(SchoolCtx);
  const say = useInstruction(text, onSay);
  const flex = school || tall ? '1 0 auto' : 1;
  return (
    <div style={{ flex, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ ...BIG, flex: 1, background: '#fff', borderRadius: 20, padding: '12px 16px', boxShadow: `0 3px 0 ${EDGE}`, fontSize: 21, lineHeight: 1.25, color: 'var(--c-ink)' }}>{text}</div>
        {say && <Speaker onClick={() => say()} />}
      </div>
      <div style={{ flex, minHeight: school ? 220 : 150, borderRadius: 34, background: children ? sceneBg : 'transparent', position: 'relative', isolation: 'isolate', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
        {sceneTop && <div style={{ position: 'absolute', top: 10, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>{sceneTop}</div>}
        {children ?? <img src={pet.img} alt="" style={{ height: '70%', maxHeight: 200, objectFit: 'contain' }} />}
        {children && peek && (
          <img src={pet.img} alt="" className="pk-anim"
            style={{ position: 'absolute', right: -14, bottom: -18, width: 104, zIndex: -1, pointerEvents: 'none', animation: 'pk-peek 3.5s ease-in-out infinite' }} />
        )}
      </div>
    </div>
  );
}

/** Біла картка під картинку в сцені. */
export function PictureCard({ children }: { children: ReactNode }) {
  return (
    <div className="pk-card" style={{ background: '#fff', borderRadius: 40, boxShadow: `0 8px 0 ${EDGE}`, padding: '14px 26px', display: 'grid', placeItems: 'center', minWidth: 150, minHeight: 150 }}>
      {children}
    </div>
  );
}

const INK = ['#E25B7A', '#7C3AED', '#16A34A', '#F08A24', '#2563EB', '#DB2777'];

/** Варіанти — білі кружечки з кольоровою буквою. Правильна зеленіє й підстрибує, хибна хитається. */
export function Balloons<T extends string | number>({
  options, correct, disabled, answerState, onPick, columns,
}: {
  options: { value: T; node?: ReactNode }[];
  correct: T;
  disabled: boolean;
  answerState: 'idle' | 'correct' | 'incorrect';
  onPick: (v: T) => void;
  /** Сітка в кілька рядків (ігри на кшталт «Знайди такий самий»: 6 / 9 / 12 картинок). */
  columns?: number;
}) {
  const school = useContext(SchoolCtx);
  const reveal = useContext(RevealCtx);
  const [sel, setSel] = useState<T | null>(null);
  // новий раунд чи повтор після помилки — кружечки знову цілі
  useEffect(() => {
    if (answerState === 'idle') setSel(null);
  }, [answerState]);
  // до 5 варіантів — один ряд (що більше, то менший кружечок); більше або задані колонки — сітка
  const n = options.length;
  const grid = n > 5 || (columns !== undefined && columns < n);
  const cols = columns ?? (n > 9 ? 4 : 3);
  // планшет: кулі крупніші (26.12)
  const d = grid ? (cols >= 4 ? 96 : 110) : n <= 3 ? 118 : n === 4 ? 104 : 82;
  const text = options.some((o) => (typeof o.node === 'string' || o.node === undefined) && String(o.node ?? o.value).length > 2);
  // 1 клас: варіант-розмітка (фішка з підписом, монети, вираз) — «пігулка» за вмістом, з переносом рядка
  const pill = school && options.some((o) => o.node !== undefined && typeof o.node !== 'string' && typeof o.node !== 'number');
  // довжину міряємо по значенню: вузол часто обгорнутий у <span>, а текст у ньому — те саме значення
  const long = options.some((o) => String(o.value).length > 6);
  // один ряд кружечків не ширший за екран: на 390 px п'ять по 82 px (і чотири по 104) вилазили за край
  const gap = n <= 3 ? 14 : 8;
  const side = !grid && !long && !pill ? `min(${d}px, calc((100vw - 32px - ${gap * (n - 1)}px) / ${n}))` : `${d}px`;
  return (
    <div className={long ? 'pk-long' : undefined} style={long
      ? { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: '4px 0 10px', flex: 'none' }
      : grid
      ? { display: 'grid', gridTemplateColumns: pill ? `repeat(${cols}, auto)` : `repeat(${cols}, ${d}px)`, justifyContent: 'center', gap: 10, padding: '4px 0 10px', flex: 'none' }
      : { display: 'flex', flexWrap: pill ? 'wrap' : 'nowrap', justifyContent: 'center', gap, padding: '4px 0 10px', flex: 'none' }}>
      {options.map((o, i) => {
        const picked = sel === o.value;
        const ok = picked && answerState === 'correct';
        const wrong = picked && answerState === 'incorrect';
        const dim = answerState === 'correct' && !picked;
        const hint = reveal && answerState === 'incorrect' && o.value === correct;
        return (
          <div key={i} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: long ? 'stretch' : 'center' }}>
            <motion.button
              type="button"
              disabled={disabled}
              whileTap={{ scale: 0.92 }}
              onClick={() => { if (disabled) return; setSel(o.value); onPick(o.value); }}
              style={{
                ...BIG,
                minWidth: side,
                height: pill || long ? 'auto' : side,
                minHeight: long ? 62 : side,
                padding: pill || long ? '10px 16px' : text ? (n === 4 && !grid ? '0 min(16px, 2vw)' : '0 16px') : 0,
                border: 0,
                borderRadius: long ? 24 : pill ? 32 : d,
                background: ok ? '#22C55E' : '#fff',
                color: ok ? '#fff' : INK[i % INK.length],
                fontSize: text ? (n === 4 && !grid ? 'min(20px, 4.2vw)' : 20) : !grid && !long && !pill ? `min(${Math.round(d * 0.56)}px, calc((100vw - 32px - ${gap * (n - 1)}px) / ${n} * 0.52))` : Math.round(d * 0.56),
                boxShadow: `0 6px 0 ${ok ? '#15803d' : '#EED9BF'}${hint ? ', 0 0 0 4px #22C55E' : ''}`,
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center',
                opacity: dim ? 0.35 : 1,
                animation: ok ? 'pk-pop .45s ease-out forwards' : wrong ? 'pk-shake .4s ease' : undefined,
              }}
            >
              {o.node ?? o.value}
            </motion.button>
            {ok && ['-46px,-34px', '46px,-30px', '-36px,36px', '40px,38px', '0,-54px'].map((p, k) => {
              const [dx, dy] = p.split(',');
              return <span key={k} style={{ position: 'absolute', left: '40%', top: '36%', fontSize: 20, ['--dx' as string]: dx, ['--dy' as string]: dy, animation: 'pk-spark .6s ease-out forwards' }}>⭐</span>;
            })}
          </div>
        );
      })}
    </div>
  );
}

/** 5 відміток прогресу (угорі гри й на екрані кінця — однаково): морквинки малим, зірки старшим. */
export function FiveStars({ filled, size = 22, icon = '🥕' }: { filled: number; size?: number; icon?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 4, fontSize: size }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} style={{ filter: i < filled ? 'none' : 'grayscale(1)', opacity: i < filled ? 1 : 0.3, transform: i < filled ? 'scale(1.1)' : 'none', transition: 'all .3s' }}>{icon}</span>
      ))}
    </div>
  );
}

/** Кнопка ✕ у шапці гри (назад у місце). */
export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Назад"
      style={{ width: 52, height: 52, borderRadius: 18, border: 0, background: '#fff', boxShadow: `0 4px 0 ${EDGE}`, fontSize: 22, color: '#B07A3C', cursor: 'pointer', fontWeight: 900 }}>✕</button>
  );
}

/** Скільки з 5 зірок прогресу заповнити, коли зроблено `part` із `total` (0…5, ціле). */
export function fiveOf(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(5, Math.round((part / total) * 5)));
}

/** Як `fiveOf`, але для поля, яке доводять до кінця: п'ята зірка лише коли зроблено все (17 з 18 — ще 4). */
export function boardStars(part: number, total: number): number {
  return total > 0 && part >= total ? 5 : Math.min(4, fiveOf(part, total));
}

/** Зірки сітки-головоломки: скільки порожніх клітинок `puzzle` уже заповнено в `grid`. */
export function filledStars(puzzle: (number | null)[][], grid: (number | null)[][]): number {
  let empty = 0;
  let filled = 0;
  puzzle.forEach((row, r) => row.forEach((v, c) => {
    if (v !== null) return;
    empty++;
    if (grid[r][c] !== null) filled++;
  }));
  return boardStars(filled, empty);
}
