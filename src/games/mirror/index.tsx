import { useInstruction } from '../shared/instructions';
import { useState } from 'react';
import type { ClassLevel, Difficulty, GameComponentProps, GameDefinition, ProfileLevel } from '../types';
import { TaskBubble } from '../shared/preschool';
import { COLORS, makeBoard, mirrorIndex, type MirrorBoard } from './core';

const TEXT = 'Зроби праву половинку такою самою, як у дзеркалі!';

function Component({ round, disabled, onAnswer, onMistake }: GameComponentProps<MirrorBoard, string>) {
  const hear = useInstruction('Зроби праву половинку такою самою, як у дзеркалі!');
  const { rows, half, cells } = round.payload;
  const [filled, setFilled] = useState<Set<number>>(() => new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const need = cells.filter((c) => c !== null).length;

  const tap = (r: number, c: number) => {
    const src = mirrorIndex(half, r, c);
    if (disabled || filled.has(src)) return;
    if (cells[src] === null) {
      setWrong(`${r}-${c}`);
      window.setTimeout(() => setWrong(null), 450);
      onMistake();
      return;
    }
    const next = new Set(filled).add(src);
    setFilled(next);
    if (next.size === need) onAnswer('done');
  };

  const cell = { aspectRatio: '1', borderRadius: 14, border: 0, padding: 0, minWidth: 0, width: '100%' } as const;
  const glow = '0 0 0 3px #fff, 0 0 14px 5px #FFD25A';

  return (
    <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <TaskBubble text={TEXT} onSay={hear} peek={false} sceneBg="#FFE9D2">
        <div style={{ margin: '0 -8px', width: 'calc(100% + 16px)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${half}, minmax(0, 1fr)) 6px repeat(${half}, minmax(0, 1fr))`, gap: 6, maxWidth: half * 2 * 136, margin: '0 auto' }}>
            {Array.from({ length: rows }, (_, r) => [
              ...Array.from({ length: half }, (_, c) => {
                const i = r * half + c;
                const color = cells[i];
                return (
                  <div key={`l${r}-${c}`} style={{ ...cell, background: color === null ? '#fff' : COLORS[color], boxShadow: filled.has(i) ? glow : '0 3px 0 rgba(120,80,30,.14)' }} />
                );
              }),
              <div key={`axis${r}`} style={{ background: 'var(--c-primary)', borderRadius: 3, margin: '-4px 0' }} />,
              ...Array.from({ length: half }, (_, c) => {
                const src = mirrorIndex(half, r, c);
                const on = filled.has(src);
                return (
                  <button key={`r${r}-${c}`} type="button" aria-label={`Клітинка ${r + 1}, ${c + 1}`} onClick={() => tap(r, c)}
                    style={{ ...cell, cursor: 'pointer', background: on ? COLORS[cells[src]!] : '#fff', boxShadow: on ? glow : '0 3px 0 rgba(120,80,30,.14)',
                      outline: wrong === `${r}-${c}` ? '4px solid #F5A623' : 'none', animation: wrong === `${r}-${c}` ? 'pk-shake .4s ease' : undefined }} />
                );
              }),
            ])}
          </div>
        </div>
      </TaskBubble>
      <div role="status" style={{ textAlign: 'center', fontFamily: 'var(--font-round)', fontWeight: 900, fontSize: 20, color: 'var(--c-ink)', minHeight: 28 }}>
        {filled.size === need ? 'Дзеркально! ⭐' : wrong ? 'Подивись ще раз: що навпроти?' : `Знайдено: ${filled.size} з ${need}`}
      </div>
    </div>
  );
}

const mirror: GameDefinition<MirrorBoard, string> = {
  id: 'mirror',
  title: 'Дзеркало',
  subject: 'logic',
  levels: ['L0', 'L3'],
  icon: '🦋',
  description: 'Домалюй другу половинку візерунка — як у дзеркалі.',
  accent: '#E0F2FE',
  generate: (d: Difficulty, level: ProfileLevel, classLevel?: ClassLevel) => {
    const cls = classLevel ?? (level === 'L0' ? 'preschool' : 'grade1');
    return { difficulty: d, rounds: [0, 1, 2].map((i) => ({ id: `r${i}`, payload: makeBoard(d, cls), answer: 'done' })) };
  },
  Component,
};

export default mirror;
