// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
const SQL = import.meta.glob('../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/**
 * Правила доступу (RLS) на справжньому Postgres у памʼяті (pglite). Мережі й Supabase не треба.
 * Заглушки: схема auth, auth.uid() з налаштування `request.jwt.claim.sub`, ролі anon/authenticated.
 * Міграції беруться з supabase/migrations як є, у порядку номерів.
 */
const MIGRATIONS = [
  '0001_analytics_events.sql',
  '0003_profiles_and_progress.sql',
  '0004_school_core.sql',
  '0005_nush_levels.sql',
  '0006_analytics_v2.sql',
];

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const CHILD_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const CHILD_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

let db: PGlite;

async function as(user: string | null) {
  await db.exec('RESET ROLE');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? '']);
  await db.exec(user ? 'SET ROLE authenticated' : 'SET ROLE anon');
}

async function count(table: string): Promise<number> {
  const r = await db.query<{ n: number }>(`select count(*)::int as n from ${table}`);
  return r.rows[0].n;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create role anon; create role authenticated;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  for (const f of MIGRATIONS) {
    const sql = SQL[`../../supabase/migrations/${f}`];
    if (!sql) throw new Error(`немає міграції ${f}`);
    await db.exec(sql);
  }
  await db.exec(`grant select, insert, update, delete on all tables in schema public to authenticated;
                 grant select on all tables in schema public to anon;`);
  await db.exec(`insert into skills(id, subject, strand, title, grade_band) values ('s1','math','x','x','L0')`);
  await db.exec(`insert into auth.users(id) values ('${A}'), ('${B}')`);

  // кожна родина пише свої рядки під своїм акаунтом
  const seed: Array<[string, string, string]> = [[A, CHILD_A, 'Перша'], [B, CHILD_B, 'Друга']];
  for (const [u, child, nick] of seed) {
    await as(u);
    await db.query(`insert into profiles(id, parent_id, nickname, age_group, avatar_id) values ($1,$2,$3,'5-6','rabbit')`, [child, u, nick]);
    await db.query(`insert into progress(profile_id, game_id) values ($1,'g1')`, [child]);
    await db.query(`insert into attempts(profile_id, game_id, correct, total) values ($1,'g1',3,5)`, [child]);
    await db.query(`insert into skill_mastery(profile_id, skill_id) values ($1,'s1')`, [child]);
    const plan = await db.query<{ id: string }>(`insert into daily_plans(profile_id, date) values ($1,'2026-12-25') returning id`, [child]);
    await db.query(`insert into daily_plan_items(plan_id, kind) values ($1,'game')`, [plan.rows[0].id]);
    await db.query(`insert into analytics_events(user_id, child_profile_id, event_name) values ($1,$2,'game_start')`, [u, child]);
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
