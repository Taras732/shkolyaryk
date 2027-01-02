import { useEffect, useState } from 'react';
import type { GameDefinition, GameComponentProps, GameLevel } from '../types';
import { StuckHelp, Task, TipFinger, boardLevel, useFinish, type Answer } from '../puzzles/shared';
import { allOff, cross, generate, hint, play } from './core';

/** Підпис гри: під завданням і в плані дня. */
const CAPTION = 'Натисни лампу — зміняться вона і сусідки';

interface P {
  n: number;
  board: boolean[];
  presses: number;
}

/** Скільки видно рамку навколо змінених ламп, мс. Стільки ж триває `lamp-ring` в index.css. */
const RING_MS = 500;

function Component({ round, onAnswer }: GameComponentProps<P, Answer>) {
  const { n, board: start, presses } = round.payload;
  const [moves, setMoves] = useState<number[]>([]);
  // id новий на кожен хід: рамка починається спочатку, навіть коли натискають швидко
  const [ring, setRing] = useState<{ cells: number[]; id: number } | null>(null);
  // лампа, на яку показує «Підказка»; будь-який хід її прибирає
  const [tip, setTip] = useState<number | null>(null);
  const b = play(start, moves, n);
  const done = allOff(b);
  useFinish(done, onAnswer);
  useEffect(() => {
    if (!ring) return;
    const t = window.setTimeout(() => setRing(null), RING_MS);
    return () => window.clearTimeout(t);
  }, [ring]);

  const show = (i: number) => {
    setTip(null);
    setRing((r) => ({ cells: cross(i, n), id: (r?.id ?? 0) + 1 }));
  };
  const tap = (i: number) => {
    if (done) return;
    setMoves([...moves, i]);
    show(i);
  };
  const back = () => {
    setMoves(moves.slice(0, -1));
    show(moves[moves.length - 1]);
  };
  const noBack = done || !moves.length;
  const btn = { flex: 1, width: 'auto', padding: 10, fontSize: 14 } as const;
  return (
    <>
      <Task
        text="Вимкни всі лампи"
        sub={<>{CAPTION}<br />Можна за {presses}. Натискань: {moves.length}</>}
        done={done}
        doneText={`Темно! Усі вимкнено за ${moves.length} 🎉`}
      />
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, gap: 8, padding: 6, width: '100%', maxWidth: 480, margin: '0 auto' }}>
        {b.map((on, i) => (
          <button
            key={i}
            type="button"
            className={on ? 'lamp on' : 'lamp'}
            aria-label={on ? 'Лампа світить' : 'Лампа вимкнена'}
            onClick={() => tap(i)}
          >
            <span className="lamp-bulb">💡</span>
            {ring?.cells.includes(i) && <span key={ring.id} className="lamp-ring" />}
            {tip === i && <TipFinger bottom={2} size="clamp(40px, 11vw, 60px)" down={false} />}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        <button type="button" className="g-btn ghost" disabled={noBack} style={{ ...btn, opacity: noBack ? 0.4 : 1 }} onClick={back}>
          ↶ Крок назад
        </button>
        <button type="button" className="g-btn ghost" style={btn} onClick={() => { setMoves([]); setRing(null); setTip(null); }}>
          ↺ Почати спочатку
        </button>
      </div>
      <StuckHelp done={done} moves={moves.length} need={presses} onHint={() => setTip(hint(b, n))} />
    </>
  );
}

const pzLights: GameDefinition<P, Answer> = {
  id: 'pz-lights',
  title: 'Вимкни всі лампи',
  subject: 'puzzles',
  levels: ['L3'],
  topLevel: 4,
  icon: '💡',
  description: CAPTION,
  accent: '#FEF9C3',
  generate: (d: GameLevel) => boardLevel(d, generate(d)),
  Component,
};

export default pzLights;
