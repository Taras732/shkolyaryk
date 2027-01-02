import { useState } from 'react';
import type { GameDefinition, GameComponentProps, Difficulty } from '../types';
import type { Move } from '../puzzles/search';
import { StuckHelp, Task, TipFinger, boardLevel, useFinish, type Answer } from '../puzzles/shared';
import { DISKS, canMove, hint, isSolved, minMoves, move, start } from './core';

const DISK_COLORS = ['#F87171', '#FB923C', '#FACC15', '#4ADE80', '#60A5FA', '#A78BFA'];
const colorOf = (size: number) => DISK_COLORS[(size - 1) % DISK_COLORS.length];
/** Низ кільця номер `k` на паличці: кільце 22 px і проміжок 2 px, перше лежить на висоті 6 px. */
const diskBottom = (k: number) => 6 + k * 24;

function Component({ round, onAnswer }: GameComponentProps<{ n: number }, Answer>) {
  const { n } = round.payload;
  const [p, setP] = useState(() => start(n));
  const [sel, setSel] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [warn, setWarn] = useState(false);
  const [tip, setTip] = useState<Move | null>(null);
  const done = isSolved(p, n);
  useFinish(done, onAnswer);
  /** Палець спершу там, звідки взяти; кільце взято — там, куди покласти. */
  const finger = tip?.[sel === null ? 0 : 1];
  const tipSize = tip ? p[tip[0]][p[tip[0]].length - 1] : 0;
  const diskLook = (size: number) => ({ width: `${25 + (size / n) * 70}%`, height: 22, borderRadius: 11 });

  const tap = (i: number) => {
    if (done) return;
    if (i !== tip?.[0]) setTip(null); // хід за підказкою зроблено або дитина пішла своїм шляхом
    if (sel === null) return p[i].length ? setSel(i) : undefined;
    if (canMove(p, sel, i)) {
      setP(move(p, sel, i));
      setMoves(moves + 1);
      setWarn(false);
    } else if (sel !== i) setWarn(true);
    setSel(null);
  };

  return (
    <>
      <Task
        text={`Переклади вежу на праву паличку`}
        sub={`Торкнись палички, потім іншої. Велике на мале не можна. Ходів: ${moves} (найменше — ${minMoves(n)})`}
        done={done}
        doneText={`Вежа на місці! Ходів: ${moves} 🎉`}
      />
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
        {p.map((peg, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Паличка ${i + 1}`}
            onClick={() => tap(i)}
            style={{ flex: 1, maxWidth: 120, height: 40 + n * 26, position: 'relative', background: sel === i ? 'var(--c-primary-soft)' : 'transparent', border: 'none', borderRadius: 12, cursor: 'pointer' }}
          >
            <div style={{ position: 'absolute', left: '50%', bottom: 6, width: 8, height: 26 + n * 26, marginLeft: -4, background: '#94A3B8', borderRadius: 4 }} />
            <div style={{ position: 'absolute', left: 4, right: 4, bottom: 0, height: 6, background: '#64748B', borderRadius: 3 }} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 6, display: 'flex', flexDirection: 'column-reverse', alignItems: 'center', gap: 2 }}>
              {peg.map((size, k) => (
                <div
                  key={k}
                  className={tip?.[0] === i && k === peg.length - 1 ? 'tip-from' : undefined}
                  style={{
                    ...diskLook(size),
                    background: colorOf(size),
                    transform: sel === i && k === peg.length - 1 ? 'translateY(-10px)' : 'none',
                    transition: 'transform .15s',
                  }}
                />
              ))}
              {tip?.[1] === i && <div className="tip-to" style={{ ...diskLook(tipSize), background: `linear-gradient(${colorOf(tipSize)}66 0 0), #fff` }} />}
            </div>
            {finger === i && <TipFinger bottom={diskBottom(peg.length + (sel === null ? 0 : 1)) + 4} size={34} down />}
          </button>
        ))}
      </div>
      {warn && <div style={{ textAlign: 'center', marginTop: 10, fontWeight: 800, color: 'var(--c-warn-ink)' }}>Велике кільце на мале класти не можна</div>}
      <button className="g-btn ghost" style={{ marginTop: 16, padding: 10, fontSize: 14 }} onClick={() => { setP(start(n)); setMoves(0); setSel(null); setTip(null); setWarn(false); }}>
        ↺ Почати спочатку
      </button>
      <StuckHelp done={done} moves={moves} need={minMoves(n)} onHint={() => { setSel(null); setTip(hint(p)); }} />
    </>
  );
}

const pzHanoi: GameDefinition<{ n: number }, Answer> = {
  id: 'pz-hanoi',
  title: 'Ханойська вежа',
  subject: 'puzzles',
  levels: ['L3'],
  icon: '🗼',
  description: 'Переклади всі кільця на іншу паличку. Велике на мале — не можна!',
  accent: '#FEF3C7',
  generate: (d: Difficulty) => boardLevel(d, { n: DISKS[d] }),
  Component,
};

export default pzHanoi;
