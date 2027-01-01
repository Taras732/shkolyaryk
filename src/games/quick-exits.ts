import { setChildItem } from '@/utils/child-storage';
import { localDay } from '@/school/game-log';

/** Гру закрили раніше за цей час від відкриття — вона зараз не зацікавила. */
export const QUICK_EXIT_MS = 5000;
/** Стільки таких закриттів за день — і «Далі» цю гру пропускає. У меню вона лишається. */
const SKIP_AFTER = 2;

type Exits = Record<string, number>;
const key = (profileId: string) => `shk.quit.v1.${profileId}`;

/** Сьогоднішні швидкі закриття дитини: гра → скільки разів. */
export function quickExits(profileId: string, now = Date.now()): Exits {
  try {
    const s = JSON.parse(localStorage.getItem(key(profileId)) ?? '{}') as { day?: string; games?: Exits };
    return s.day === localDay(now) ? s.games ?? {} : {};
  } catch {
    return {};
  }
}

export function noteQuickExit(profileId: string, gameId: string, now = Date.now()): void {
  const games = quickExits(profileId, now);
  try {
    setChildItem(profileId, key(profileId), JSON.stringify({ day: localDay(now), games: { ...games, [gameId]: (games[gameId] ?? 0) + 1 } }));
  } catch {
    // без памʼяті «Далі» йде просто за списком
  }
}

/**
 * Наступна гра місця за списком по колу, без тих, що дитина сьогодні двічі одразу закрила.
 * Закрила всі — просто наступна: «Далі» завжди кудись веде. undefined — інших ігор у місці немає.
 */
export function nextGame(list: string[], current: string, exits: Exits): string | undefined {
  const at = list.indexOf(current);
  if (at < 0) return undefined;
  const rest = [...list.slice(at + 1), ...list.slice(0, at)];
  return rest.find((id) => (exits[id] ?? 0) < SKIP_AFTER) ?? rest[0];
}
