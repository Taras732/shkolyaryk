// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { A, B, CHILD_A, CHILD_B, as as asUser, createTestDb, seedChild } from './test-db';

/** Правила доступу (RLS) на справжньому Postgres у памʼяті (pglite): див. test-db.ts. */

let db: PGlite;

const as = (user: string | null) => asUser(db, user);

async function count(table: string): Promise<number> {
  const r = await db.query<{ n: number }>(`select count(*)::int as n from ${table}`);
  return r.rows[0].n;
}

beforeAll(async () => {
  db = await createTestDb();
  // кожна родина пише свої рядки під своїм акаунтом
  const seed: Array<[string, string, string]> = [[A, CHILD_A, 'Перша'], [B, CHILD_B, 'Друга']];
  for (const [u, child, nick] of seed) {
    await seedChild(db, u, child, nick);
    await db.query(`insert into analytics_events(user_id, child_profile_id, event_name) values ($1,null,'app_open')`, [u]);
  }
});

describe('родина бачить лише своїх (RLS)', () => {
  const tables = ['profiles', 'progress', 'attempts', 'analytics_events'];

  it('перший бачить свої рядки', async () => {
    await as(A);
    expect(await count('profiles')).toBe(1);
    expect(await count('progress')).toBe(1);
    expect(await count('attempts')).toBe(1);
    expect(await count('analytics_events')).toBe(2);
    const r = await db.query<{ id: string }>('select id from profiles');
    expect(r.rows[0].id).toBe(CHILD_A);
  });

  it('другий бачить 0 рядків першого в профілях, прогресі й подіях', async () => {
    await as(B);
    for (const t of tables) {
      const r = await db.query<{ n: number }>(
        t === 'profiles' ? `select count(*)::int n from profiles where id = $1`
        : t === 'analytics_events' ? `select count(*)::int n from analytics_events where user_id = $1`
        : `select count(*)::int n from ${t} where profile_id = $1`,
        [t === 'analytics_events' ? A : CHILD_A],
      );
      expect(r.rows[0].n, t).toBe(0);
    }
    expect(await count('profiles')).toBe(1); // лише своя
  });

  it('без входу не видно нічого', async () => {
    await as(null);
    for (const t of tables) expect(await count(t), t).toBe(0);
  });

  it('чужі рядки не можна ні змінити, ні видалити, ні вписати від чужого імені', async () => {
    await as(B);
    await db.query(`update profiles set nickname = 'злам' where id = $1`, [CHILD_A]);
    await db.query(`delete from progress where profile_id = $1`, [CHILD_A]);
    await expect(db.query(`insert into progress(profile_id, game_id) values ($1,'g2')`, [CHILD_A])).rejects.toThrow();
    await expect(db.query(`insert into profiles(parent_id, nickname, age_group, avatar_id) values ($1,'x','5-6','rabbit')`, [A])).rejects.toThrow();
    await expect(db.query(`insert into analytics_events(user_id, event_name) values ($1,'game_start')`, [A])).rejects.toThrow();
    await as(A);
    const r = await db.query<{ nickname: string }>('select nickname from profiles');
    expect(r.rows[0].nickname).toBe('Перша');
    expect(await count('progress')).toBe(1);
  });

  it('засвоєння і план дня: чужих не видно, не змінити й не перевісити свій рядок на чужу дитину', async () => {
    await as(B);
    for (const t of ['skill_mastery', 'daily_plans', 'daily_plan_items']) expect(await count(t), t).toBe(1);
    await db.query(`update daily_plan_items set status = 'done'`);
    await db.query(`update skill_mastery set mastery = 1`);
    await expect(db.query(`update progress set profile_id = $1`, [CHILD_A])).rejects.toThrow();
    await expect(db.query(`update daily_plans set profile_id = $1`, [CHILD_A])).rejects.toThrow();
    await expect(db.query(`update profiles set parent_id = $1`, [A])).rejects.toThrow();
    await as(A);
    expect((await db.query<{ status: string }>('select status from daily_plan_items')).rows[0].status).toBe('pending');
    expect(Number((await db.query<{ mastery: string }>('select mastery from skill_mastery')).rows[0].mastery)).toBe(0);
    await as(null);
    for (const t of ['skill_mastery', 'daily_plans', 'daily_plan_items']) expect(await count(t), t).toBe(0);
  });

  it('подію не можна змінити після запису', async () => {
    await as(A);
    await db.query(`update analytics_events set event_name = 'perf'`);
    const r = await db.query<{ event_name: string }>(`select event_name from analytics_events order by event_name`);
    expect(r.rows.map((x) => x.event_name)).toEqual(['app_open', 'game_start']);
  });
});
