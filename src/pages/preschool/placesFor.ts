import type { ChildProfile } from '@/stores/useProfileStore';
import { gamesForClass, profileClass, HUB_HIDDEN } from '@/games/registry';
import type { Subject } from '@/games/types';
import { resolvePlan } from '@/school/plan-resolve';
import { POOLS } from '@/school/smart-plan';
import { PLACES, VISIBLE_PLACES, type Place } from './places';

/**
 * Місця на карті за класом (26.12): дошкілля — свій набір, школярі — ті самі місця,
 * а всередині предмети їхнього класу. Одна головна для всіх.
 */
const SCHOOL: { id: string; title: string; subjects: Subject[]; en?: Subject[] }[] = [
  { id: 'mountain', title: 'Лічильна Гора', subjects: ['math'] },
  { id: 'island', title: 'Острів Слів', subjects: ['language'], en: ['english'] },
  { id: 'forest', title: 'Ліс Загадок', subjects: ['logic', 'puzzles'] },
  { id: 'cave', title: 'Печера Скарбів', subjects: ['memory', 'attention'] },
  { id: 'garden', title: 'Чарівний Сад', subjects: ['science', 'world'] },
  { id: 'cottage', title: 'Хатинка друга', subjects: ['life'] },
];

export function placesFor(profile: ChildProfile): Place[] {
  const cls = profileClass(profile);
  if (cls === 'preschool') return VISIBLE_PLACES;
  const games = gamesForClass(cls).filter((g) => !HUB_HIDDEN.has(g.id));
  const plan = new Set(resolvePlan(profile).map((p) => p.gameId));
  const core = new Set(Object.values(POOLS[cls]).flat());
  const rank = (id: string) => (plan.has(id) ? 2 : 0) + (core.has(id) ? 1 : 0);
  const pick = (subjects: Subject[]) =>
    games.filter((g) => subjects.includes(g.subject)).map((g) => g.id).sort((a, b) => rank(b) - rank(a));

  return SCHOOL.map((s): Place => {
    const look = PLACES.find((p) => p.id === s.id)!;
    const uk = pick(s.subjects);
    const en = s.en ? pick(s.en) : [];
    return { ...look, hidden: false, title: s.title, games: uk.length ? uk : en, en: uk.length && en.length ? en : undefined };
  }).filter((p) => p.games.length > 0);
}
