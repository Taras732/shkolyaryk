import { describe, expect, it } from 'vitest';
import { buildCabinet, eventsToFacts, logToFacts, type CabinetEvent } from './parent-cabinet-core';
import type { Skill, SkillMastery } from './types';

const NOW = new Date(2026, 11, 5, 12, 0, 0).getTime();
const H = 3600_000;

const sk = (id: string, band: Skill['grade_band'], title = id): Skill => ({
  id, subject: 'Математика', strand: 'A', topic: null, title, grade_band: band,
  mastery_threshold: 0.8, review_interval_days: 3, sort: 0, created_at: '2026-01-01',
});
const SKILLS = [sk('add', 'L1', 'Додавання'), sk('sub', 'L1', 'Віднімання'), sk('cnt', 'L0'), sk('mul', 'L2')];
const skillsOf = (g: string) => (g === 'g-add' ? ['add'] : g === 'g-sub' ? ['sub'] : []);
const gamesBySkill = new Map([['add', ['g-add']], ['sub', ['g-sub']]]);

function play(gameId: string, at: number, results: boolean[], hints = 0): CabinetEvent[] {
  const ev: CabinetEvent[] = [{ name: 'game_start', at, props: { gameId, level: 1 } }];
  results.forEach((correct, i) => ev.push({ name: 'task_answer', at: at + 1000 * (i + 1), props: { gameId, correct, task: i } }));
  for (let i = 0; i < hints; i++) ev.push({ name: 'hint_used', at: at + 500, props: { gameId, task: i } });
  ev.push({ name: 'game_finish', at: at + 60_000, props: { gameId, level: 1, durationMs: 120_000 } });
  return ev;
}
const run = (events: CabinetEvent[], mastery: SkillMastery[] = []) =>
  buildCabinet({ facts: eventsToFacts(events), now: NOW, skills: SKILLS, mastery, classLevel: 'grade1', skillsOf, gamesBySkill });

describe('eventsToFacts', () => {
  it('збирає відповіді, підказки й тривалість у один підхід', () => {
    const f = eventsToFacts(play('g-add', NOW - H, [true, false, true], 2));
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ answers: 3, wrong: 1, hints: 2, durationMs: 120_000, finished: true });
  });
  it('гра-поле без правильних відповідей: відповіді й помилки з game_finish', () => {
    const [f] = eventsToFacts([
      { name: 'game_start', at: NOW, props: { gameId: 'g-board', level: 1 } },
      { name: 'task_answer', at: NOW + 1, props: { gameId: 'g-board', correct: false } },
      { name: 'game_finish', at: NOW + 2, props: { gameId: 'g-board', level: 1, tasks: 6, mistakes: 3, durationMs: 1000 } },
    ]);
    expect(f).toMatchObject({ answers: 9, wrong: 3, finished: true });
  });

  it('кидає чужі події без гри', () => {
    expect(eventsToFacts([{ name: 'app_open', at: NOW, props: {} }])).toEqual([]);
  });
  it('відповідь без старту теж рахується', () => {
    const f = eventsToFacts([{ name: 'task_answer', at: NOW, props: { gameId: 'g-add', correct: false } }]);
    expect(f[0]).toMatchObject({ answers: 1, wrong: 1, finished: false });
  });
});

describe('buildCabinet', () => {
  it('тема з багатьма помилками потрапляє в «де важко», вдала — ні', () => {
    const ev = [
      ...play('g-add', NOW - 2 * H, [false, false, true, false, true, false]),
      ...play('g-sub', NOW - H, [true, true, true, true, true, true]),
    ];
    const c = run(ev);
    expect(c.hard.map((h) => h.skillId)).toEqual(['add']);
    expect(c.hard[0]).toMatchObject({ title: 'Додавання', answers: 6, wrong: 4, gameId: 'g-add' });
  });

  it('менше 5 відповідей — тема не потрапляє в «де важко»', () => {
    expect(run(play('g-add', NOW - H, [false, false, false, false])).hard).toEqual([]);
  });

  it('підказки теж рахуються як труднощі', () => {
    const c = run(play('g-add', NOW - H, [true, true, true, true, true], 3));
    expect(c.hard.map((h) => h.skillId)).toEqual(['add']);
  });

  it('💡 після помилки не рахується як друга помилка', () => {
    // 2 помилки з 10, після кожної дитина відкрила 💡 (так шле GameShell) — це 20%, а не 40%
    const c = run(play('g-add', NOW - H, [false, true, false, true, true, true, true, true, true, true], 2));
    expect(c.hard).toEqual([]);
  });

  it('найважча тема перша, не більше пʼяти', () => {
    const c = run([
      ...play('g-add', NOW - 3 * H, [false, false, true, true, true, true]),
      ...play('g-sub', NOW - 2 * H, [false, false, false, true, true, true]),
    ]);
    expect(c.hard.map((h) => h.skillId)).toEqual(['sub', 'add']);
  });

  it('не більше пʼяти тем у «де важко»', () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const ev = many.flatMap((id, i) => play(`g-${id}`, NOW - (i + 1) * H, [false, false, false, false, false]));
    const c = buildCabinet({
      facts: eventsToFacts(ev), now: NOW, skills: SKILLS, mastery: [], classLevel: 'grade1',
      skillsOf: (g) => [g.slice(2)], gamesBySkill: new Map(),
    });
    expect(c.hard).toHaveLength(5);
  });

  it('«потренувати» веде в ту гру навички, де дитина помилялась, а не в першу зі списку', () => {
    const c = buildCabinet({
      facts: eventsToFacts([
        ...play('g-add2', NOW - 2 * H, [false, false, false, false, true]),
        ...play('g-add', NOW - H, [true, true, true, true, true]),
      ]),
      now: NOW, skills: SKILLS, mastery: [], classLevel: 'grade1',
      skillsOf: (g) => (g.startsWith('g-add') ? ['add'] : []),
      gamesBySkill: new Map([['add', ['g-add', 'g-add2']]]),
    });
    expect(c.hard[0]).toMatchObject({ skillId: 'add', gameId: 'g-add2' });
  });

  it('дні й хвилини за тиждень; старіше тижня не рахується', () => {
    const c = run([
      ...play('g-add', NOW - H, [true]),
      ...play('g-add', NOW - 3 * 24 * H, [true]),
      ...play('g-add', NOW - 20 * 24 * H, [true]),
    ]);
    expect(c.days).toHaveLength(7);
    expect(c.activeDays).toBe(2);
    expect(c.games).toBe(2);
    expect(c.minutes).toBe(4);
  });

  it('пройдені теми: опанована позначена', () => {
    const mastery: SkillMastery[] = [{ profile_id: 'p', skill_id: 'sub', mastery: 1, status: 'mastered', last_practiced_at: '2026-12-05', updated_at: '' }];
    const c = run([...play('g-add', NOW - 2 * H, [true, true]), ...play('g-sub', NOW - H, [true, true])], mastery);
    expect(c.practiced.map((p) => [p.skillId, p.mastered])).toEqual([['sub', true], ['add', false]]);
  });

  it('програма групи: пройдено / в роботі / не починали (лише свій рівень)', () => {
    const mastery: SkillMastery[] = [{ profile_id: 'p', skill_id: 'sub', mastery: 1, status: 'mastered', last_practiced_at: null, updated_at: '' }];
    const c = run(play('g-add', NOW - H, [true]), mastery);
    expect(c.program).toEqual({ total: 2, mastered: 1, inProgress: 1, notStarted: 0 });
    expect(run([]).program).toEqual({ total: 2, mastered: 0, inProgress: 0, notStarted: 2 });
  });

  it('без подій — порожньо, без винятків', () => {
    const c = run([]);
    expect(c).toMatchObject({ games: 0, activeDays: 0, minutes: null, hard: [], practiced: [] });
  });
});

describe('запасний журнал', () => {
  it('помилки в журналі дають «де важко», хвилини невідомі', () => {
    const log = Array.from({ length: 2 }, (_, i) => ({ at: NOW - (i + 1) * H, gameId: 'g-add', difficulty: 1, mistakes: 3, stars: 1, total: 5 }));
    const c = buildCabinet({ facts: logToFacts(log), now: NOW, skills: SKILLS, mastery: [], classLevel: 'grade1', skillsOf, gamesBySkill });
    expect(c.hard.map((h) => h.skillId)).toEqual(['add']);
    expect(c.minutes).toBeNull();
  });
});
