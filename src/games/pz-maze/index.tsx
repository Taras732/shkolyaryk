import { useEffect, useMemo, useState } from 'react';
import type { GameDefinition, GameComponentProps, Difficulty, ProfileLevel } from '../types';
import { usePreschool } from '../shared/preschool';
import { KidsMaze, KID_PAIRS, type KidP } from './kids';
import { StuckHelp, Task, boardLevel, pickOne, useFinish, type Answer } from '../puzzles/shared';
import { E, N, S, SIZE, W, generate, pathLength, step, type Dir } from './core';

const HEROES = [
  ['🐭', '🧀'],
  ['🐰', '🥕'],
  ['🐝', '🌻'],
  ['🐶', '🦴'],
  ['🐿️', '🌰'],
];

interface P {
  n: number;
  walls: number[];
  hero: string;
  goal: string;
  /** Дошкільний лабіринт (намальовані герої, вести пальцем). */
  kid?: boolean;
}

/** Розмір для малих: 4×4 → 5×5 → 6×6 (шкільний — 4/6/8). */
const KID_SIZE: Record<Difficulty, number> = { 1: 4, 2: 5, 3: 6 };

const ORDER: Dir[] = ['up', 'right', 'down', 'left'];

function Component(props: GameComponentProps<P, Answer>) {
  const preschool = usePreschool();
  if (preschool && props.round.payload.kid) return <KidsMaze {...(props as GameComponentProps<KidP, Answer>)} />;
  return <SchoolMaze {...props} />;
}

function SchoolMaze({ round, onAnswer }: GameComponentProps<P, Answer>) {
  const { n, walls, hero, goal } = round.payload;
  const [pos, setPos] = useState(0);
  const [moves, setMoves] = useState(0);
  const need = useMemo(() => pathLength(walls, n), [walls, n]);
  const done = pos === n * n - 1;
  useFinish(done, onAnswer);
  const go = (d: Dir) => {
    if (done) return;
    setPos((p) => step(walls, n, p, d));
    if (step(walls, n, pos, d) !== pos) setMoves((k) => k + 1); // у стіну — не хід
  };

  // стрілки клавіатури — для планшета з клавіатурою і компʼютера
  useEffect(() => {
    const keys: Record<string, Dir> = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };
    const h = (e: KeyboardEvent) => {
      if (keys[e.key]) {
        e.preventDefault();
        go(keys[e.key]);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const line = '3px solid #475569';
  return (
    <>
      <Task text={`Проведи ${hero} до ${goal}`} sub="Стрілками внизу або торкнись сусідньої клітинки" done={done} doneText={`Смакота! ${hero}${goal} 🎉`} />
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, width: '100%', maxWidth: 480, margin: '0 auto', background: 'var(--c-card)', border: line }}>
        {walls.map((w, i) => {
          // клітинка поруч із героєм: у який бік від героя вона лежить
          const fromHero = [pos - n, pos + 1, pos + n, pos - 1].indexOf(i);
          const near = fromHero !== -1 && !(fromHero === 1 && i % n === 0) && !(fromHero === 3 && pos % n === 0);
          return (
            <div
              key={i}
              onClick={() => near && go(ORDER[fromHero])}
              style={{
                aspectRatio: '1',
                borderTop: w & N ? line : 'none',
                borderRight: w & E ? line : 'none',
                borderBottom: w & S ? line : 'none',
                borderLeft: w & W ? line : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: n > 6 ? 22 : 30,
                cursor: near ? 'pointer' : 'default',
              }}
            >
              {i === pos ? hero : i === n * n - 1 ? goal : ''}
            </div>
          );
        })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 64px)', gap: 6, justifyContent: 'center', marginTop: 14 }}>
        <span />
        <button className="g-btn soft" style={{ padding: 12 }} aria-label="Вгору" onClick={() => go('up')}>⬆️</button>
        <span />
        <button className="g-btn soft" style={{ padding: 12 }} aria-label="Ліворуч" onClick={() => go('left')}>⬅️</button>
        <button className="g-btn soft" style={{ padding: 12 }} aria-label="Вниз" onClick={() => go('down')}>⬇️</button>
        <button className="g-btn soft" style={{ padding: 12 }} aria-label="Праворуч" onClick={() => go('right')}>➡️</button>
      </div>
      <StuckHelp done={done} moves={moves} need={need} />
    </>
  );
}

const pzMaze: GameDefinition<P, Answer> = {
  id: 'pz-maze',
  title: 'Лабіринт',
  subject: 'puzzles',
  levels: ['L0', 'L3'],
  icon: '🌀',
  description: 'Проведи звірятко через лабіринт до смаколика.',
  accent: '#DCFCE7',
  generate: (d: Difficulty, level: ProfileLevel) => {
    // унікальний id: GameShell ключує раунд за id — зі сталим зміна рівня лишала старого героя на новій дошці
    const id = `maze-${d}-${Math.random().toString(36).slice(2, 8)}`;
    if (level === 'L0') {
      const n = KID_SIZE[d];
      const [hero, goal] = pickOne(KID_PAIRS);
      return boardLevel(d, { n, walls: generate(n), hero, goal, kid: true }, id);
    }
    const n = SIZE[d];
    const [hero, goal] = pickOne(HEROES);
    return boardLevel(d, { n, walls: generate(n), hero, goal }, id);
  },
  Component,
};

export default pzMaze;
