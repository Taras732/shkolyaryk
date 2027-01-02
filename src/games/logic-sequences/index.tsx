import { useMemo, type CSSProperties } from 'react';
import type { GameDefinition, GameComponentProps, Difficulty, LevelData, Round, ProfileLevel, ClassLevel } from '../types';
import { PromptCard, ChoiceGrid, numberDecoys } from '../shared/ui';
import { createRng, type Rng } from '../life-scenarios/core';
import { shuffleWith } from '../cube-net/core';
import { freshSeed } from '../seed';

interface Payload {
  sequence: number[];
  hidden: number;
  /** Найбільше число, яке можна показати серед варіантів. */
  top: number;
}

/** Вид ряду: число — сталий крок саме такий (−1 = назад по одному); 'linear' — крок випадковий зі `steps`. */
type Mode = number | 'linear' | 'triangular' | 'doubling';

interface Config {
  /** Загальна довжина ряду (видимі елементи + 1 схований). */
  length: number;
  max: number;
  /** Кроки для 'linear'. */
  steps: number[];
  /** Чи може 'linear' іти назад. */
  descending: boolean;
  /** Види, які є в кожній грі. */
  always: Mode[];
  /** Звідки добираємо решту до 5: кожен запис — щонайбільше один раз. */
  extra: Mode[];
}

const ROUNDS = 5;
/** Дошкілля: «−1» і «+2» лише в межах 10, навіть коли «+1» — до 20. */
const KIDS_MAX = 10;
const KIDS_MODES: Mode[] = [1, -1, 2];

function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: Rng, arr: T[]): T {
  return arr[randInt(rng, 0, arr.length - 1)];
}

function configFor(difficulty: Difficulty, level: ProfileLevel, cls?: ClassLevel): Config {
  if (level === 'L0') {
    const kids = { steps: [], descending: false, always: KIDS_MODES, extra: KIDS_MODES };
    if (difficulty === 1) return { length: 4, max: 10, ...kids };
    if (difficulty === 2) return { length: 4, max: 15, ...kids };
    return { length: 5, max: 20, ...kids };
  }
  // L3. «Подвоєння» по одному в always і extra — тому за гру їх 1 або 2
  if (difficulty === 1) return { length: 4, max: 60, steps: [2, 3, 5], descending: false, always: Array<Mode>(ROUNDS).fill('linear'), extra: [] };
  if (difficulty === 2) return { length: 5, max: 100, steps: [3], descending: true, always: ['linear', 'linear', 'linear', 'doubling'], extra: ['linear', 'doubling'] };
  // 1–2 клас рахують до 100
  const max = cls === 'grade1' || cls === 'grade2' ? 100 : 200;
  return { length: 5, max, steps: [2, 3, 4], descending: true, always: ['triangular', 'doubling', 'linear'], extra: ['triangular', 'doubling', 'linear'] };
}

/** Ряд зі сталим кроком (від'ємний — назад), у межах [0, max]. */
function buildLinear(rng: Rng, length: number, max: number, step: number): number[] {
  const range = Math.abs(step) * (length - 1);
  const start = step < 0
    ? randInt(rng, range + 1, Math.max(range + 1, max))
    : randInt(rng, 0, Math.max(0, max - range));
  return Array.from({ length }, (_, i) => start + step * i);
}

/** Трикутний ряд: крок зростає на 1 щоразу (1,3,6,10,15…). */
function buildTriangular(rng: Rng, length: number): number[] {
  const startStep = randInt(rng, 1, 3);
  const startVal = randInt(rng, 0, 5);
  const seq: number[] = [startVal];
  let step = startStep;
  for (let i = 0; i < length - 1; i++) {
    seq.push(seq[i] + step);
    step += 1;
  }
  return seq;
}

/** Подвоєння: кожен наступний елемент удвічі більший. */
function buildDoubling(rng: Rng, length: number): number[] {
  const start = pick(rng, [1, 2, 3]);
  const seq: number[] = [start];
  for (let i = 0; i < length - 1; i++) seq.push(seq[i] * 2);
  return seq;
}

function buildSequence(rng: Rng, cfg: Config, mode: Mode): number[] {
  if (mode === 'triangular') return buildTriangular(rng, cfg.length);
  if (mode === 'doubling') return buildDoubling(rng, cfg.length);
  if (mode === 'linear') {
    const step = pick(rng, cfg.steps);
    return buildLinear(rng, cfg.length, cfg.max, cfg.descending && rng() < 0.5 ? -step : step);
  }
  return buildLinear(rng, cfg.length, mode === 1 ? cfg.max : KIDS_MAX, mode);
}

export function generate(
  difficulty: Difficulty,
  level: ProfileLevel,
  classLevel?: ClassLevel,
  seed: number = freshSeed(),
): LevelData<Payload, number> {
  const rng = createRng(seed ^ 0x5eed ^ (difficulty * 7919) ^ (level === 'L0' ? 17 : 31));
  const cfg = configFor(difficulty, level, classLevel);
  const rounds: Round<Payload, number>[] = [];
  // суміш видів відома наперед і перемішана, а не випадкова щоразу
  const modes = shuffleWith([...cfg.always, ...shuffleWith(cfg.extra, rng).slice(0, ROUNDS - cfg.always.length)], rng);
  // без повторів: на L0 рядів мало (крок +2 до 10 — лише 5), і той самий ряд випадав кілька разів за гру
  const seen = new Set<string>();
  for (let i = 0; i < ROUNDS; i++) {
    let sequence = buildSequence(rng, cfg, modes[i]);
    const prevAnswer = rounds[i - 1]?.answer;
    for (let t = 0; t < 50 && (seen.has(sequence.join(',')) || sequence[sequence.length - 1] === prevAnswer); t++) sequence = buildSequence(rng, cfg, modes[i]);
    seen.add(sequence.join(','));
    const hidden = sequence.length - 1;
    rounds.push({
      id: `r${i}`,
      payload: { sequence, hidden, top: Math.max(cfg.max, sequence[hidden]) },
      answer: sequence[hidden],
    });
  }
  return { difficulty, rounds };
}

/** Ряд завжди в один рядок: на вузькому екрані картки вужчають, а не переносяться. */
const cardStyle: CSSProperties = {
  width: 64, // саме width: картка-обгортка міряє ряд за ним, а не за flex-basis
  flexShrink: 1,
  minWidth: 0,
  padding: '10px 0',
  textAlign: 'center',
  fontWeight: 800,
  fontFamily: 'var(--font-round)',
  border: '1px solid var(--c-line)',
  borderRadius: 14,
  background: 'var(--c-card)',
  color: 'var(--c-ink)',
};

const hiddenCardStyle: CSSProperties = {
  ...cardStyle,
  background: 'var(--c-primary-soft)',
  color: 'var(--c-primary)',
  border: '1.5px dashed var(--c-primary)',
};

/** Варіанти відповіді: поруч із правильною, але не більші за межу рівня. */
export function optionsFor({ sequence, hidden, top }: Payload): number[] {
  const lastDiff = hidden > 0 ? Math.abs(sequence[hidden] - sequence[hidden - 1]) : 1;
  return numberDecoys(sequence[hidden], 4, Math.max(3, lastDiff * 2), 0, top);
}

function Component({ round, disabled, answerState, onAnswer }: GameComponentProps<Payload, number>) {
  const { sequence, hidden } = round.payload;
  const answer = round.answer;
  // numberDecoys() кличе Math.random() — рахуємо один раз на round.id, щоб варіанти
  // не тасувались заново при кожному ре-рендері (напр. після невірної відповіді).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const options = useMemo(() => optionsFor(round.payload).map((v) => ({ value: v })), [round.id]);

  return (
    <>
      <PromptCard question="Продовж ряд: яке число наступне?" answerState={answerState}>
        <div
          data-testid="sequence-row"
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 6,
            fontSize: sequence.length > 4 ? 'min(22px, 5vw)' : 28,
            margin: '8px auto',
            maxWidth: 'min(340px, 100%)',
          }}
        >
          {sequence.map((n, idx) => (
            <div key={idx} style={idx === hidden ? hiddenCardStyle : cardStyle}>
              {idx === hidden ? '?' : n}
            </div>
          ))}
        </div>
      </PromptCard>
      <ChoiceGrid options={options} correct={answer} disabled={disabled} answerState={answerState} onPick={onAnswer} />
    </>
  );
}

const logicSequences: GameDefinition<Payload, number> = {
  id: 'logic-sequences',
  title: 'Послідовності',
  subject: 'logic',
  levels: ['L0', 'L3'],
  icon: '🧩',
  description: 'Продовж ряд: яке число наступне?',
  accent: '#DCFCE7',
  generate,
  Component,
  // TODO(A2-логіка): skills після seed skill-graph логіки
};

export default logicSequences;
