import { useInstruction } from '../shared/instructions';
import { useRef, useState, type PointerEvent } from 'react';
import type { ClassLevel, Difficulty, GameComponentProps, GameDefinition, ProfileLevel } from '../types';
import { TaskBubble } from '../shared/preschool';
import { LEVELS, SIZE, isSolved, moveTo, parse, position, range, type Band, type Car } from './core';

const TEXT = 'Звільни дорогу червоній машині!';
const PAINT = ['#4A90E2', '#4CAF6D', '#F5A623', '#9B6FD6', '#2BB7B0', '#D98BB5', '#8C9AAF', '#C49A6C', '#7BBF3F', '#5C6BC0', '#E8C547'];
const FONT = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;
const KEY = { ...FONT, flex: '0 1 92px', minWidth: 0, height: 72, borderRadius: 22, border: 0, background: '#fff', boxShadow: '0 5px 0 #F1E3CF', fontSize: 30, color: 'var(--c-ink)', cursor: 'pointer' } as const;

interface P {
  layout: string;
}

function Component({ round, disabled, onAnswer }: GameComponentProps<P, string>) {
  const hear = useInstruction('Звільни дорогу червоній машині!');
  const [cars, setCars] = useState<Car[]>(() => parse(round.payload.layout));
  const [history, setHistory] = useState<Car[][]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; px: number } | null>(null);
  const start = useRef<{ id: string; at: number; cell: number; lo: number; hi: number } | null>(null);
  const done = isSolved(cars);
  const selected = cars.find((c) => c.id === sel);
  const reach = selected ? range(cars, selected.id) : null;

  const commit = (id: string, to: number) => {
    const car = cars.find((c) => c.id === id)!;
    if (to === position(car)) return;
    const next = cars.map((c) => (c.id === id ? moveTo(c, to) : c));
    setHistory([...history, cars]);
    setCars(next);
    if (isSolved(next)) {
      setSel(null);
      onAnswer('out');
    }
  };

  const nudge = (dir: -1 | 1) => {
    if (!selected || !reach || disabled || done) return;
    const to = position(selected) + dir;
    if (to < reach[0] || to > reach[1]) {
      setShake(selected.id);
      window.setTimeout(() => setShake(null), 400);
      return;
    }
    commit(selected.id, to);
  };

  const down = (e: PointerEvent<HTMLButtonElement>, car: Car) => {
    if (disabled || done) return;
    const board = e.currentTarget.parentElement!.getBoundingClientRect();
    const [lo, hi] = range(cars, car.id);
    start.current = { id: car.id, at: car.horizontal ? e.clientX : e.clientY, cell: board.width / SIZE, lo, hi };
    e.currentTarget.setPointerCapture(e.pointerId);
    setSel(car.id);
  };
  const shift = (e: PointerEvent, car: Car) => {
    const s = start.current!;
    const d = (car.horizontal ? e.clientX : e.clientY) - s.at;
    return Math.max((s.lo - position(car)) * s.cell, Math.min((s.hi - position(car)) * s.cell, d));
  };
  const move = (e: PointerEvent, car: Car) => {
    if (start.current?.id === car.id) setDrag({ id: car.id, px: shift(e, car) });
  };
  const up = (e: PointerEvent, car: Car) => {
    if (start.current?.id !== car.id) return;
    const to = position(car) + Math.round(shift(e, car) / start.current.cell);
    start.current = null;
    setDrag(null);
    commit(car.id, to);
  };

  const pct = (n: number) => `${(n * 100) / SIZE}%`;
  const arrows = selected && !selected.horizontal ? (['⬆', '⬇'] as const) : (['⬅', '➡'] as const);

  return (
    <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <TaskBubble text={TEXT} onSay={hear} peek={false} sceneBg="#FFE9D2">
        <div style={{ position: 'relative', width: '100%', maxWidth: 560, padding: '8px 14px 8px 8px', background: '#B9A58C', borderRadius: 24 }}>
          <div style={{ position: 'relative', width: '100%', aspectRatio: '1', background: '#8E8578', borderRadius: 16 }}>
            {Array.from({ length: SIZE * SIZE }, (_, i) => (
              <div key={i} style={{ position: 'absolute', left: pct(i % SIZE), top: pct(Math.floor(i / SIZE)), width: pct(1), height: pct(1), padding: 4 }}>
                <div style={{ width: '100%', height: '100%', borderRadius: 10, background: Math.floor(i / SIZE) === 2 ? '#A89A86' : '#9A9184' }} />
              </div>
            ))}
            {cars.map((car, i) => {
              const red = car.id === 'R';
              const px = drag?.id === car.id ? drag.px : 0;
              const out = red && done;
              return (
                <button key={car.id} type="button" aria-label={red ? 'Червона машина' : `Машина ${i}`} aria-pressed={sel === car.id}
                  onPointerDown={(e) => down(e, car)} onPointerMove={(e) => move(e, car)} onPointerUp={(e) => up(e, car)}
                  onPointerCancel={() => { start.current = null; setDrag(null); }}
                  onClick={() => !done && setSel(car.id)}
                  style={{ position: 'absolute', left: pct(car.col), top: pct(car.row), width: pct(car.horizontal ? car.len : 1), height: pct(car.horizontal ? 1 : car.len),
                    border: 0, padding: 5, background: 'transparent', touchAction: 'none', cursor: 'grab', zIndex: sel === car.id ? 2 : 1,
                    transform: out ? 'translateX(130%)' : car.horizontal ? `translateX(${px}px)` : `translateY(${px}px)`,
                    transition: out ? 'transform .8s ease-in' : drag?.id === car.id ? 'none' : 'left .15s, top .15s' }}>
                  <span style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', flexDirection: car.horizontal ? 'row' : 'column', gap: '16%',
                    borderRadius: 20, background: red ? '#E5483F' : PAINT[(i - 1) % PAINT.length], boxShadow: sel === car.id ? '0 0 0 5px #FFD25A' : 'inset 0 -6px 0 rgba(0,0,0,.18)',
                    animation: shake === car.id ? 'pk-shake .4s ease' : undefined }}>
                    {red ? (
                      <span style={{ fontFamily: 'var(--font-round)', fontSize: 54, lineHeight: 1 }}>🚗</span>
                    ) : (
                      [0, 1].map((k) => <span key={k} style={{ width: car.horizontal ? '18%' : '60%', height: car.horizontal ? '60%' : '18%', borderRadius: 8, background: 'rgba(255,255,255,.65)' }} />)
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {/* виїзд праворуч від червоної машини */}
          <div style={{ position: 'absolute', right: 0, top: `calc(8px + (100% - 16px) * ${2 / SIZE})`, height: `calc((100% - 16px) / ${SIZE})`, width: 14, background: '#FFD25A' }} />
        </div>
      </TaskBubble>
      <div role="status" style={{ ...FONT, textAlign: 'center', fontSize: 17, color: 'var(--c-mut)' }}>
        {done ? 'Виїхала! ⭐' : shake ? 'Туди не проїхати — зайнято' : selected ? 'Тягни машину або тисни стрілку' : 'Торкнись машини'}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
        {arrows.map((a, k) => (
          <button key={a} type="button" aria-label={selected && !selected.horizontal ? (k ? 'Вниз' : 'Вгору') : k ? 'Праворуч' : 'Ліворуч'}
            onClick={() => nudge(k ? 1 : -1)} style={{ ...KEY, background: '#FFE7CF', opacity: selected && !done ? 1 : 0.4 }}>
            {a}
          </button>
        ))}
        <button type="button" aria-label="Крок назад" style={{ ...KEY, opacity: history.length ? 1 : 0.4 }}
          onClick={() => { if (!history.length || done) return; setCars(history[history.length - 1]); setHistory(history.slice(0, -1)); }}>
          ↶
        </button>
        <button type="button" aria-label="Почати спочатку" style={{ ...KEY, opacity: history.length ? 1 : 0.4 }}
          onClick={() => { if (done) return; setCars(parse(round.payload.layout)); setHistory([]); setSel(null); }}>
          ↺
        </button>
      </div>
    </div>
  );
}

const PLAN: Record<'kid' | 'school', Record<Difficulty, [Band, number]>> = {
  kid: { 1: ['A', 3], 2: ['B', 3], 3: ['C', 2] },
  school: { 1: ['B', 3], 2: ['D', 2], 3: ['E', 2] },
};

const traffic: GameDefinition<P, string> = {
  id: 'traffic',
  title: 'Затор',
  subject: 'puzzles',
  levels: ['L0', 'L3'],
  icon: '🚗',
  description: 'Розсунь машинки, щоб червона виїхала із затору.',
  accent: '#FEE2E2',
  generate: (d: Difficulty, level: ProfileLevel, classLevel?: ClassLevel) => {
    const kid = classLevel ? classLevel === 'preschool' : level === 'L0';
    const [band, count] = PLAN[kid ? 'kid' : 'school'][d];
    const pool = [...LEVELS[band]];
    const rounds = Array.from({ length: count }, (_, i) => ({ id: `r${i}`, payload: { layout: pool.splice(Math.floor(Math.random() * pool.length), 1)[0] }, answer: 'out' }));
    return { difficulty: d, rounds };
  },
  Component,
};

export default traffic;
