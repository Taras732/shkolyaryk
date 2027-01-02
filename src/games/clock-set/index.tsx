import { useInstruction } from '../shared/instructions';
import { useRef, useState, type PointerEvent } from 'react';
import type { ClassLevel, Difficulty, GameComponentProps, GameDefinition, ProfileLevel } from '../types';
import { TaskBubble } from '../shared/preschool';
import { digital, hourOf, makeTasks, wrap, type ClockTask } from './core';

const FONT = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;
const HOUR = '#E5483F';
const MINUTE = '#2F6FD0';

const point = (deg: number, r: number) => ({ x: 100 + r * Math.sin((deg * Math.PI) / 180), y: 100 - r * Math.cos((deg * Math.PI) / 180) });

function Component({ round, disabled, answerState, onAnswer }: GameComponentProps<ClockTask, number>) {
  const hear = useInstruction('Постав стрілки на потрібний час.');
  const { scene, target, start, step } = round.payload;
  const [time, setTime] = useState(start);
  const [tries, setTries] = useState(0);
  const hand = useRef<'hour' | 'minute' | null>(null);
  const hourDeg = time / 2;
  const minuteDeg = (time % 60) * 6;
  const text = `Постав годинник: ${scene.text.toLowerCase()} о ${digital(target)}`;

  /** Кут пальця на циферблаті: градуси від дванадцятої за годинниковою. */
  const angle = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - b.left - b.width / 2;
    const y = e.clientY - b.top - b.height / 2;
    return { deg: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, r: (Math.hypot(x, y) / b.width) * 200 };
  };
  const drag = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled || !hand.current) return;
    const { deg } = angle(e);
    setTime((t) => {
      if (hand.current === 'hour') return wrap(Math.round((deg - (t % 60) / 2) / 30) * 60 + (t % 60));
      const minutes = (Math.round(deg / 6 / step) * step) % 60;
      return t - (t % 60) + minutes;
    });
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    const p = angle(e);
    const off = (d: number) => Math.abs(((p.deg - d + 540) % 360) - 180);
    // торкнулись біля краю — довга стрілка, ближче до центру — коротка; поруч з обома — ближча за кутом
    hand.current = !step || p.r < 45 || (off(hourDeg) < off(minuteDeg) && p.r < 65) ? 'hour' : 'minute';
    e.currentTarget.setPointerCapture(e.pointerId);
    drag(e);
  };

  let hint = step ? 'Коротка стрілка — години, довга — хвилини' : 'Крути коротку стрілку';
  if (answerState === 'correct') hint = 'Саме вчасно! ⭐';
  else if (answerState === 'incorrect' || tries >= 2) {
    const h = hourOf(target);
    const m = target % 60;
    if (hourOf(time) !== h) hint = m ? `Коротка стрілка — одразу після ${h}` : `Коротка стрілка має показувати на ${h}`;
    else hint = `Довга стрілка має показувати на ${m / 5 || 12}`;
  }

  const button = (label: string, name: string, delta: number, color: string) => (
    <button type="button" aria-label={name} onClick={() => !disabled && setTime(wrap(time + delta))}
      style={{ ...FONT, height: 76, borderRadius: 24, border: `4px solid ${color}`, background: '#fff', color, fontSize: 24, cursor: 'pointer', boxShadow: '0 5px 0 #F1E3CF' }}>
      {label}
    </button>
  );
  const h = point(hourDeg, 46);
  const m = point(minuteDeg, 70);

  return (
    <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <TaskBubble text={text} onSay={hear} peek={false} sceneBg="#FFE9D2">
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <span style={{ ...FONT, fontSize: 70, lineHeight: 1.1 }}>{scene.emoji}</span>
            <span style={{ ...FONT, fontSize: 46, color: 'var(--c-ink)', background: '#fff', borderRadius: 20, padding: '4px 20px', boxShadow: '0 5px 0 #F1E3CF' }}>{digital(target)}</span>
          </div>
          <svg viewBox="0 0 200 200" role="img" aria-label={`Годинник показує ${digital(time)}`}
            onPointerDown={down} onPointerMove={drag} onPointerUp={() => { hand.current = null; }} onPointerCancel={() => { hand.current = null; }}
            style={{ width: '100%', maxWidth: 370, touchAction: 'none', cursor: 'pointer' }}>
            <circle cx="100" cy="100" r="96" fill="#fff" stroke="var(--c-primary)" strokeWidth="7" />
            {Array.from({ length: 12 }, (_, i) => {
              const p = point((i + 1) * 30, 78);
              return (
                <text key={i} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" style={{ ...FONT, fontSize: 18, fill: 'var(--c-ink)' }}>
                  {i + 1}
                </text>
              );
            })}
            <line x1="100" y1="100" x2={m.x} y2={m.y} stroke={MINUTE} strokeWidth="6" strokeLinecap="round" />
            <line x1="100" y1="100" x2={h.x} y2={h.y} stroke={HOUR} strokeWidth="10" strokeLinecap="round" />
            <circle cx="100" cy="100" r="8" fill="var(--c-ink)" />
          </svg>
        </div>
      </TaskBubble>
      <div role="status" style={{ ...FONT, textAlign: 'center', fontSize: 17, color: 'var(--c-mut)' }}>{hint}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {button('− година', 'Година назад', -60, HOUR)}
        {button('+ година', 'Година вперед', 60, HOUR)}
        {step > 0 && button('− хвилини', 'Хвилини назад', -step, MINUTE)}
        {step > 0 && button('+ хвилини', 'Хвилини вперед', step, MINUTE)}
      </div>
      <button type="button" className="g-btn primary" style={{ minHeight: 68, fontSize: 24 }}
        onClick={() => { if (disabled) return; if (time !== target) setTries(tries + 1); onAnswer(time); }}>
        Готово
      </button>
    </div>
  );
}

const clockSet: GameDefinition<ClockTask, number> = {
  id: 'clock-set',
  title: 'Постав годинник',
  subject: 'math',
  levels: ['L0', 'L3'],
  icon: '⏰',
  description: 'Переведи стрілки так, щоб годинник показував потрібний час.',
  accent: '#E0E7FF',
  skillsFor: (d, cl) => [(cl === 'preschool' || cl === 'grade1') && d <= 2 ? 'math.measure.l1.clock-hours' : 'math.measure.l2.time-units'],
  generate: (d: Difficulty, level: ProfileLevel, classLevel?: ClassLevel) => {
    const cls = classLevel ?? (level === 'L0' ? 'preschool' : 'grade1');
    return { difficulty: d, rounds: makeTasks(d, cls, 4).map((t, i) => ({ id: `r${i}`, payload: t, answer: t.target })) };
  },
  Component,
};

export default clockSet;
