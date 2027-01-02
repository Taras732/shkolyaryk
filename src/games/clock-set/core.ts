import type { ClassLevel, Difficulty } from '../types';

export interface Scene {
  emoji: string;
  /** «Прокидаємось» — далі йде «о 7:00». */
  text: string;
  hour: number;
}

export const SCENES: Scene[] = [
  { emoji: '🌅', text: 'Прокидаємось', hour: 7 },
  { emoji: '🥣', text: 'Снідаємо', hour: 8 },
  { emoji: '🎒', text: 'Вирушаємо в дорогу', hour: 9 },
  { emoji: '🌳', text: 'Йдемо гуляти', hour: 11 },
  { emoji: '🍲', text: 'Обідаємо', hour: 1 },
  { emoji: '🧩', text: 'Граємось', hour: 4 },
  { emoji: '🍽', text: 'Вечеряємо', hour: 6 },
  { emoji: '🌙', text: 'Лягаємо спати', hour: 9 },
];

export interface ClockTask {
  scene: Scene;
  /** Потрібний час і час на годиннику спочатку — хвилини від 12:00 (0..719). */
  target: number;
  start: number;
  /** Крок хвилинної стрілки; 0 — лише цілі години. */
  step: number;
}

const STEP: Record<'kid' | 'school', Record<Difficulty, number>> = {
  kid: { 1: 0, 2: 0, 3: 30 },
  school: { 1: 30, 2: 15, 3: 5 },
};

export const DAY = 720;
export const wrap = (m: number) => ((m % DAY) + DAY) % DAY;
export const hourOf = (m: number) => Math.floor(m / 60) || 12;
export const digital = (m: number) => `${hourOf(m)}:${String(m % 60).padStart(2, '0')}`;

export function makeTasks(difficulty: Difficulty, cls: ClassLevel, count: number, rng: () => number = Math.random): ClockTask[] {
  const step = STEP[cls === 'preschool' ? 'kid' : 'school'][difficulty];
  const pool = [...SCENES];
  return Array.from({ length: count }, () => {
    const scene = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const minutes = step ? Math.floor(rng() * (60 / step)) * step : 0;
    const target = wrap(scene.hour * 60 + minutes);
    const start = wrap((scene.hour + 2 + Math.floor(rng() * 8)) * 60);
    return { scene, target, start, step };
  });
}
