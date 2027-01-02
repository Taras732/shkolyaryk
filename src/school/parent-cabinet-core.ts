// Чисте ядро кабінету батьків на даних подій: без БД і React, час — параметром.
// Джерело — події аналітики (task_answer, hint_used, game_start/finish) або,
// якщо подій ще немає, локальний журнал ігор (game-log.ts).

import { localDay, type LogEntry } from './game-log';
import type { GradeBand, Skill, SkillMastery } from './types';

export interface CabinetEvent {
  name: string;
  at: number;
  props: Record<string, unknown>;
}

/** Один підхід до гри. */
export interface PlayFact {
  at: number;
  gameId: string;
  level: number;
  answers: number;
  wrong: number;
  hints: number;
  /** null — тривалість невідома (запасний журнал). */
  durationMs: number | null;
  finished: boolean;
}

export const MIN_ANSWERS_HARD = 5;
export const HARD_SHARE = 0.3;
export const MAX_HARD = 5;

const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Події → підходи. Відповіді й підказки липнуть до останнього відкритого підходу тієї ж гри. */
export function eventsToFacts(events: CabinetEvent[]): PlayFact[] {
  const sorted = [...events].sort((a, b) => a.at - b.at);
  const facts: PlayFact[] = [];
  const open = new Map<string, PlayFact>();
  const current = (gameId: string, at: number): PlayFact => {
    let f = open.get(gameId);
    if (!f) {
      // подію старту могло не бути (втрачена): рахуємо підхід за першою відповіддю
      f = { at, gameId, level: 1, answers: 0, wrong: 0, hints: 0, durationMs: null, finished: false };
      open.set(gameId, f);
      facts.push(f);
    }
    return f;
  };
  for (const e of sorted) {
    const gameId = typeof e.props.gameId === 'string' ? e.props.gameId : null;
    if (!gameId) continue;
    if (e.name === 'game_start') {
      const f: PlayFact = { at: e.at, gameId, level: num(e.props.level, 1), answers: 0, wrong: 0, hints: 0, durationMs: null, finished: false };
      open.set(gameId, f);
      facts.push(f);
    } else if (e.name === 'task_answer') {
      const f = current(gameId, e.at);
      f.answers++;
      if (e.props.correct === false) f.wrong++;
    } else if (e.name === 'hint_used') {
      current(gameId, e.at).hints++;
    } else if (e.name === 'game_finish') {
      const f = current(gameId, e.at);
      f.finished = true;
      // ігри-поля (BOARD_DONE) шлють лише помилки: правильних відповідей немає — беремо підсумок фінішу
      if (f.answers === f.wrong && typeof e.props.tasks === 'number') {
        const mistakes = num(e.props.mistakes, f.wrong);
        f.wrong = Math.max(f.wrong, mistakes);
        f.answers = Math.max(f.answers, num(e.props.tasks) + mistakes);
      }
      f.durationMs = num(e.props.durationMs, 0);
      f.level = num(e.props.level, f.level);
      open.delete(gameId);
    } else if (e.name === 'game_abandon') {
      open.delete(gameId);
    }
  }
  return facts;
}

/** Запасне джерело: журнал ігор. Відповідей = раунди + помилки (кожна помилка — ще одна спроба). */
export function logToFacts(log: LogEntry[]): PlayFact[] {
  return log.map((e) => ({
    at: e.at,
    gameId: e.gameId,
    level: e.difficulty,
    answers: (e.total ?? 5) + e.mistakes,
    wrong: e.mistakes,
    hints: 0,
    durationMs: null,
    finished: true,
  }));
}

export interface CabinetInput {
  facts: PlayFact[];
  now: number;
  skills: Skill[];
  mastery: SkillMastery[];
  /** Клас дитини (preschool, grade1…grade4) — визначає програму. */
  classLevel: string;
  /** Навички, які гра тренує на цьому рівні. */
  skillsOf: (gameId: string, level: number) => string[];
  /** skillId → ігри класу дитини, що його тренують (запасний вибір для «потренувати»). */
  gamesBySkill: Map<string, string[]>;
}

export interface HardTopic {
  skillId: string;
  title: string;
  answers: number;
  wrong: number;
  hints: number;
  /** Частка відповідей з помилкою або підказкою, 0..1. */
  share: number;
  gameId: string | null;
}

export interface PracticedTopic {
  skillId: string;
  title: string;
  answers: number;
  mastered: boolean;
}

export interface Cabinet {
  days: { day: string; games: number; minutes: number }[];
  activeDays: number;
  games: number;
  /** null — тривалість невідома (дані з запасного журналу). */
  minutes: number | null;
  practiced: PracticedTopic[];
  hard: HardTopic[];
  program: { total: number; mastered: number; inProgress: number; notStarted: number };
}

const BAND: Record<string, GradeBand> = { preschool: 'L0', grade1: 'L1', grade2: 'L2', grade3: 'L3', grade4: 'L4' };

export function bandOf(classLevel: string): GradeBand | null {
  return BAND[classLevel] ?? null;
}

export function buildCabinet(input: CabinetInput): Cabinet {
  const { now, skills, mastery, classLevel, skillsOf, gamesBySkill } = input;

  const days: Cabinet['days'] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    days.push({ day: localDay(d.getTime()), games: 0, minutes: 0 });
  }
  const byDay = new Map(days.map((d) => [d.day, d]));
  const week = input.facts.filter((f) => byDay.has(localDay(f.at)));

  let durationKnown = false;
  for (const f of week) {
    const d = byDay.get(localDay(f.at))!;
    d.games++;
    if (f.durationMs !== null) {
      durationKnown = true;
      d.minutes += f.durationMs / 60000;
    }
  }
  for (const d of days) d.minutes = Math.round(d.minutes);

  // навичка → підсумок за тиждень
  const titleOf = new Map(skills.map((s) => [s.id, s.title]));
  const acc = new Map<string, { answers: number; wrong: number; hints: number; struggled: number; finished: number; trouble: Map<string, number> }>();
  for (const f of week) {
    for (const sid of new Set(skillsOf(f.gameId, f.level))) {
      const a = acc.get(sid) ?? { answers: 0, wrong: 0, hints: 0, struggled: 0, finished: 0, trouble: new Map<string, number>() };
      a.answers += f.answers;
      a.wrong += f.wrong;
      a.hints += f.hints;
      // 💡 відкривається лише після помилки, тож підказка — та сама відповідь, що й помилка: не рахуємо двічі
      const struggled = Math.max(f.wrong, f.hints);
      a.struggled += struggled;
      if (f.finished) a.finished++;
      a.trouble.set(f.gameId, (a.trouble.get(f.gameId) ?? 0) + struggled);
      acc.set(sid, a);
    }
  }
  const masteredIds = new Set(mastery.filter((m) => m.status === 'mastered').map((m) => m.skill_id));

  const hard: HardTopic[] = [];
  const practiced: PracticedTopic[] = [];
  for (const [skillId, a] of acc) {
    const title = titleOf.get(skillId) ?? skillId;
    if (a.finished > 0) practiced.push({ skillId, title, answers: a.answers, mastered: masteredIds.has(skillId) });
    if (a.answers < MIN_ANSWERS_HARD) continue;
    const share = Math.min(1, a.struggled / a.answers);
    if (share < HARD_SHARE) continue;
    // потренувати там, де дитина найбільше помилялась; інакше — перша гра навички
    const played = [...a.trouble].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0]?.[0];
    hard.push({ skillId, title, answers: a.answers, wrong: a.wrong, hints: a.hints, share, gameId: played ?? gamesBySkill.get(skillId)?.[0] ?? null });
  }
  hard.sort((x, y) => y.share - x.share || y.answers - x.answers || x.skillId.localeCompare(y.skillId));
  practiced.sort((x, y) => Number(y.mastered) - Number(x.mastered) || y.answers - x.answers || x.skillId.localeCompare(y.skillId));

  // програма групи: усі навички свого рівня
  const band = bandOf(classLevel);
  const own = band ? skills.filter((s) => s.grade_band === band) : [];
  const touched = new Set(input.facts.flatMap((f) => skillsOf(f.gameId, f.level)));
  const practicedAt = new Set(mastery.filter((m) => m.last_practiced_at).map((m) => m.skill_id));
  let done = 0;
  let going = 0;
  for (const s of own) {
    if (masteredIds.has(s.id)) done++;
    else if (touched.has(s.id) || practicedAt.has(s.id)) going++;
  }

  return {
    days,
    activeDays: days.filter((d) => d.games > 0).length,
    games: week.length,
    minutes: durationKnown ? days.reduce((s, d) => s + d.minutes, 0) : null,
    practiced,
    hard: hard.slice(0, MAX_HARD),
    program: { total: own.length, mastered: done, inProgress: going, notStarted: own.length - done - going },
  };
}
