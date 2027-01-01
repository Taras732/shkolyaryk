import { useMemo, useState } from 'react';
import type { GameDefinition, GameComponentProps, Difficulty, ProfileLevel } from '../types';
import { usePreschool } from '../shared/preschool';
import { KidsSort, type KidSortP } from './kids';
import type { Move } from '../puzzles/search';
import { StuckHelp, Task, TipFinger, boardLevel, useFinish, type Answer } from '../puzzles/shared';
import { CAP, COLORS, KID_LEVELS, canPour, fingerAt, generate, hint, isSolved, pour, solve, tipSpans, type Tubes } from './core';

type P = { tubes: Tubes; cap?: number; kid?: boolean };

function Component(props: GameComponentProps<P, Answer>) {
  const preschool = usePreschool();
  if (preschool && props.round.payload.kid) return <KidsSort {...(props as GameComponentProps<KidSortP, Answer>)} />;
  return <SchoolSort {...props} />;
}

/** Низ шару номер `k`: шар 32 px і проміжок 2 px, перший лежить на висоті 8 px. */
const layerBottom = (k: number) => 8 + k * 34;
const layerLook = (k: number) => ({ height: 32, borderRadius: k === 0 ? '0 0 18px 18px' : 4 });

function SchoolSort({ round, onAnswer }: GameComponentProps<P, Answer>) {
  const start = round.payload.tubes;
  const [t, setT] = useState(start);
  const [sel, setSel] = useState<number | null>(null);
  const [history, setHistory] = useState<Tubes[]>([]);
  // підказка: хід або, у глухому куті, «назад» — вона тримається, поки дитина з нього не вийде
  const [tip, setTip] = useState<Move | 'back' | null>(null);
  const need = useMemo(() => solve(start)?.length, [start]);
  const done = isSolved(t);
  useFinish(done, onAnswer);
  const pouring = tip && tip !== 'back' ? { from: tip[0], to: tip[1], ...tipSpans(t, tip) } : null;
  /** Палець спершу там, звідки взяти; пробірку взято — там, куди лити. */
  const at = pouring && (sel === null ? { tube: pouring.from, ...fingerAt(pouring.lift) } : { tube: pouring.to, ...fingerAt(pouring.land) });

  const tap = (i: number) => {
    if (done) return;
    if (pouring && i !== pouring.from) setTip(null); // хід за підказкою зроблено або дитина пішла своїм шляхом
    if (sel === null) return t[i].length ? setSel(i) : undefined;
    if (sel !== i && canPour(t, sel, i)) {
      setT(pour(t, sel, i));
      setHistory([...history, t]);
    }
    setSel(null);
  };
  const back = () => {
    const prev = history[history.length - 1];
    setT(prev);
    setHistory(history.slice(0, -1));
    setSel(null);
    setTip(tip === 'back' && !hint(prev) ? 'back' : null);
  };
  const noBack = done || !history.length;
  const btn = { flex: 1, width: 'auto', padding: 10, fontSize: 14 } as const;

  return (
    <>
      <Task text="Посортуй кольори: у кожній пробірці — один колір" done={done}
        sub={tip === 'back'
          ? <span style={{ color: 'var(--c-warn-ink)' }}>Звідси вже не розкласти. Зроби крок назад або почни спочатку</span>
          : `Торкнись пробірки, потім іншої. Ходів: ${history.length}`} />
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        {t.map((tube, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Пробірка ${i + 1}`}
            onClick={() => tap(i)}
            style={{
              position: 'relative',
              width: 50,
              height: CAP * 34 + 14,
              display: 'flex',
              flexDirection: 'column-reverse',
              gap: 2,
              padding: '4px 4px 8px',
              borderLeft: `3px solid ${sel === i ? 'var(--c-primary)' : '#94A3B8'}`,
              borderRight: `3px solid ${sel === i ? 'var(--c-primary)' : '#94A3B8'}`,
              borderBottom: `3px solid ${sel === i ? 'var(--c-primary)' : '#94A3B8'}`,
              borderTop: 'none',
              borderRadius: '0 0 24px 24px',
              background: 'var(--c-card)',
              cursor: 'pointer',
              transform: sel === i ? 'translateY(-10px)' : 'none',
              transition: 'transform .15s',
            }}
          >
            {tube.map((c, k) => (
              <div key={k} className={pouring?.from === i && k >= pouring.lift[0] ? 'tip-from' : undefined} style={{ ...layerLook(k), background: COLORS[c] }} />
            ))}
            {pouring?.to === i && Array.from({ length: pouring.land[1] - pouring.land[0] }, (_, k) => (
              <div key={`tip${k}`} className="tip-to" style={{ ...layerLook(pouring.land[0] + k), background: `${COLORS[pouring.color]}66` }} />
            ))}
            {at?.tube === i && <TipFinger bottom={layerBottom(at.slot)} size={30} down={at.down} />}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
        <button type="button" className="g-btn ghost" disabled={noBack} style={{ ...btn, position: 'relative', opacity: noBack ? 0.4 : 1 }} onClick={back}>
          ↶ Крок назад
          {tip === 'back' && <TipFinger bottom="70%" size={34} down />}
        </button>
        <button type="button" className="g-btn ghost" style={btn} onClick={() => { setT(start); setHistory([]); setSel(null); setTip(null); }}>
          ↺ Почати спочатку
        </button>
      </div>
      <StuckHelp done={done} moves={history.length} need={need} onHint={() => { setSel(null); setTip(hint(t) ?? 'back'); }} />
    </>
  );
}

const pzSort: GameDefinition<P, Answer> = {
  id: 'pz-sort',
  title: 'Сортуй кольори',
  subject: 'puzzles',
  levels: ['L0', 'L3'],
  icon: '🧪',
  description: 'Переливай кольори між пробірками, щоб у кожній був один колір.',
  accent: '#FCE7F3',
  generate: (d: Difficulty, level: ProfileLevel) => {
    const id = `sort-${d}-${Math.random().toString(36).slice(2, 8)}`; // унікальний: інакше зміна рівня лишає стару дошку
    if (level === 'L0') return boardLevel(d, { tubes: generate(d, Math.random, true), cap: KID_LEVELS[d].cap, kid: true }, id);
    return boardLevel(d, { tubes: generate(d) }, id);
  },
  Component,
};

export default pzSort;
