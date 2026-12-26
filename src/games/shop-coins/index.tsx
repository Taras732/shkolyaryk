import { useInstruction } from '../shared/instructions';
import { useState } from 'react';
import type { ClassLevel, Difficulty, GameComponentProps, GameDefinition, ProfileLevel } from '../types';
import { TaskBubble } from '../shared/preschool';
import { fewest, hryvnia, makeTasks, type ShopTask } from './core';

const FONT = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;

/** Монета (до 10 грн) — кружечок, купюра — прямокутник. */
function Money({ v, onClick, label, small }: { v: number; onClick: () => void; label: string; small?: boolean }) {
  const note = v >= 20;
  const d = small ? 64 : 84;
  const bg = note ? (v >= 50 ? '#CBB8F0' : '#BFE3B4') : v >= 5 ? '#FFD25A' : '#E3E6EE';
  return (
    <button type="button" aria-label={label} onClick={onClick}
      style={{ ...FONT, width: note ? d * 1.3 : d, height: note ? d * 0.8 : d, minHeight: 64, borderRadius: note ? 14 : '50%', border: `4px ${note ? 'double' : 'solid'} rgba(120,80,30,.35)`,
        background: bg, color: 'var(--c-ink)', fontSize: small ? 22 : 28, lineHeight: 1, cursor: 'pointer', boxShadow: '0 4px 0 rgba(120,80,30,.22)', padding: 0 }}>
      {v}
      <span style={{ display: 'block', fontSize: 13, ...FONT }}>грн</span>
    </button>
  );
}

function Component({ round, disabled, answerState, onAnswer }: GameComponentProps<ShopTask, number>) {
  const hear = useInstruction('Поклади на прилавок стільки гривень, скільки коштує покупка.');
  const { item, animal, price, money } = round.payload;
  const [coins, setCoins] = useState<{ id: number; v: number }[]>([]);
  const [nextId, setNextId] = useState(0);
  const [tries, setTries] = useState(0);
  const sum = coins.reduce((s, c) => s + c.v, 0);
  const text = `${animal.name} хоче купити ${item.name}. Ціна — ${price} ${hryvnia(price)}.`;

  const add = (v: number) => {
    if (disabled || coins.length >= 18) return;
    setCoins([...coins, { id: nextId, v }]);
    setNextId(nextId + 1);
  };
  const submit = () => {
    if (disabled || !coins.length) return;
    if (sum !== price) setTries(tries + 1);
    onAnswer(sum);
  };

  let hint = coins.length >= 18 ? 'Прилавок повний — спробуй більші монети' : 'Торкнись монети на прилавку, щоб забрати';
  if (answerState === 'incorrect') hint = sum < price ? 'Ще замало — додай грошей' : 'Забагато — забери щось із прилавка';
  else if (answerState === 'correct') hint = 'Саме стільки! Дякую! ⭐';
  else if (tries >= 2) hint = `Підказка: ${fewest(price, money).join(' + ')}`;

  return (
    <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <TaskBubble text={text} onSay={hear} peek={false} sceneBg="#FFE9D2">
        <div style={{ width: '100%', alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
            <img src={`/count/${animal.img}.webp`} alt={animal.name} style={{ width: 130, height: 130, objectFit: 'contain' }} />
            <div style={{ background: '#fff', borderRadius: 28, padding: '10px 22px', textAlign: 'center', boxShadow: '0 5px 0 #F1E3CF' }}>
              <div style={{ ...FONT, fontSize: 68, lineHeight: 1.1 }}>{item.emoji}</div>
              <div style={{ ...FONT, fontSize: 24, color: 'var(--c-ink)' }}>{price} грн</div>
            </div>
          </div>
          <div style={{ flex: 1, minHeight: 170, background: '#E8C28E', borderTop: '10px solid #C8965A', borderRadius: 22, padding: 10, display: 'flex', flexWrap: 'wrap', gap: 8, alignContent: 'center', justifyContent: 'center' }}>
            {coins.length === 0 && <div style={{ ...FONT, fontSize: 18, color: '#6B4A24' }}>Це прилавок. Поклади сюди гроші</div>}
            {coins.map((c) => (
              <Money key={c.id} v={c.v} small label={`Забрати ${c.v} грн`} onClick={() => !disabled && setCoins(coins.filter((x) => x.id !== c.id))} />
            ))}
          </div>
          <div style={{ ...FONT, textAlign: 'center', fontSize: 48, lineHeight: 1.1, color: answerState === 'correct' ? 'var(--c-ok-ink)' : 'var(--c-ink)' }} aria-live="polite">
            {sum} {hryvnia(sum)}
          </div>
        </div>
      </TaskBubble>
      <div role="status" style={{ ...FONT, textAlign: 'center', fontSize: 16, color: 'var(--c-mut)' }}>{hint}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
        {money.map((v) => (
          <Money key={v} v={v} label={`Покласти ${v} грн`} onClick={() => add(v)} />
        ))}
      </div>
      <button type="button" className="g-btn primary" style={{ minHeight: 68, fontSize: 24, opacity: coins.length ? 1 : 0.5 }} onClick={submit}>
        Готово
      </button>
    </div>
  );
}

const shopCoins: GameDefinition<ShopTask, number> = {
  id: 'shop-coins',
  title: 'Крамниця друга',
  subject: 'math',
  levels: ['L0', 'L3'],
  icon: '🛒',
  description: 'Набери монетами рівно стільки, скільки коштує покупка.',
  accent: '#FEF3C7',
  skillsFor: (_d, cl) => [cl === 'grade3' || cl === 'grade4' ? 'math.measure.l3.money' : 'math.measure.l1.money-play'],
  generate: (d: Difficulty, level: ProfileLevel, classLevel?: ClassLevel) => {
    const cls = classLevel ?? (level === 'L0' ? 'preschool' : 'grade1');
    return { difficulty: d, rounds: makeTasks(d, cls, 4).map((t, i) => ({ id: `r${i}`, payload: t, answer: t.price })) };
  },
  Component,
};

export default shopCoins;
