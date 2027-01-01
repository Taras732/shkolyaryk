import { setChildItem } from '@/utils/child-storage';

/**
 * Іскри й наліпки (26.12): 1 іскра за розвʼязане завдання, кожні 15 — подарунок (одна з двох наліпок).
 * Без серій, таймерів і втрат. Локально, по профілю.
 */
export const PER_GIFT = 15;
export const DAILY_ROUNDS = 3;

export const STICKER_SETS = [
  { id: 'farm', title: 'Ферма', items: ['🐮', '🐷', '🐔', '🐴', '🐑', '🐐', '🦆', '🐶', '🐱', '🐰', '🦃', '🐝'] },
  { id: 'forest', title: 'Ліс', items: ['🦊', '🐻', '🦌', '🦔', '🐺', '🦉', '🐿️', '🦡', '🐗', '🐸', '🍄', '🌲'] },
  { id: 'sea', title: 'Море', items: ['🐳', '🐬', '🐙', '🦀', '🐠', '🐟', '🦈', '🐢', '🦞', '🦐', '🐚', '⛵'] },
  { id: 'space', title: 'Космос', items: ['🚀', '🛸', '🌙', '⭐', '☀️', '🪐', '☄️', '🌍', '🔭', '🛰️', '👽', '🤖'] },
  { id: 'sweets', title: 'Смаколики', items: ['🍓', '🍉', '🍎', '🍌', '🍇', '🍒', '🍩', '🧁', '🍭', '🍪', '🍦', '🎂'] },
  { id: 'magic', title: 'Чари', items: ['🦄', '🐉', '🏰', '👑', '💎', '🔮', '🪄', '🌈', '🎠', '🧸', '🎁', '🏆'] },
] as const;

export const ALL_STICKERS: string[] = STICKER_SETS.flatMap((s) => [...s.items]);

export interface Sparks {
  total: number;
  day: string;
  rounds: Record<string, number>;
  stickers: string[];
}

export const emptySparks = (): Sparks => ({ total: 0, day: '', rounds: {}, stickers: [] });
const key = (profileId: string) => `shk.sparks.v1.${profileId}`;

export function loadSparks(profileId: string): Sparks {
  try {
    return { ...emptySparks(), ...(JSON.parse(localStorage.getItem(key(profileId)) ?? '{}') as Partial<Sparks>) };
  } catch {
    return emptySparks();
  }
}

export function saveSparks(profileId: string, s: Sparks): void {
  try {
    setChildItem(profileId, key(profileId), JSON.stringify(s));
  } catch {
    // без памʼяті іскри не збережуться, гра не страждає
  }
}

export function earn(s: Sparks, gameId: string, tasks: number, day: string): { sparks: Sparks; gained: number } {
  const rounds = s.day === day ? s.rounds : {};
  const played = rounds[gameId] ?? 0;
  const gained = played < DAILY_ROUNDS ? tasks : 0;
  return { sparks: { ...s, day, total: s.total + gained, rounds: { ...rounds, [gameId]: played + 1 } }, gained };
}

export const giftsPending = (s: Sparks) =>
  Math.max(0, Math.min(Math.floor(s.total / PER_GIFT), ALL_STICKERS.length) - s.stickers.length);

export const toNextGift = (s: Sparks) => (giftsPending(s) > 0 ? PER_GIFT : s.total % PER_GIFT);

export function giftChoices(s: Sparks, rng: () => number = Math.random): string[] {
  const pool = ALL_STICKERS.filter((x) => !s.stickers.includes(x));
  const out: string[] = [];
  while (out.length < 2 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

export const takeSticker = (s: Sparks, sticker: string): Sparks =>
  s.stickers.includes(sticker) ? s : { ...s, stickers: [...s.stickers, sticker] };
