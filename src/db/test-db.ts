import { PGlite } from '@electric-sql/pglite';
const SQL = import.meta.glob('../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/**
 * Справжній Postgres у памʼяті (pglite) з усіма міграціями. Мережі й Supabase не треба.
 * Заглушки: схема auth, auth.uid() з налаштування `request.jwt.claim.sub`, ролі anon/authenticated.
 * Міграції беруться з supabase/migrations як є, у порядку номерів: нова потрапляє сюди сама.
 */
export const A = '11111111-1111-1111-1111-111111111111';
export const B = '22222222-2222-2222-2222-222222222222';
export const CHILD_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
export const CHILD_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

/** Виконувати далі від імені акаунта; null — без входу. */
export async function as(db: PGlite, user: string | null): Promise<void> {
  await db.exec('RESET ROLE');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? '']);
  await db.exec(user ? 'SET ROLE authenticated' : 'SET ROLE anon');
}

/** Дитина з рядком у кожній таблиці, яка про неї щось тримає. Пише сам акаунт, через правила доступу. */
export async function seedChild(db: PGlite, user: string, child: string, nickname: string): Promise<void> {
  await as(db, user);
  await db.query(`insert into profiles(id, parent_id, nickname, age_group, avatar_id) values ($1,$2,$3,'5-6','rabbit')`, [child, user, nickname]);
  await db.query(`insert into progress(profile_id, game_id) values ($1,'g1')`, [child]);
  await db.query(`insert into attempts(profile_id, game_id, correct, total) values ($1,'g1',3,5)`, [child]);
  await db.query(`insert into skill_mastery(profile_id, skill_id) values ($1,'s1')`, [child]);
  const plan = await db.query<{ id: string }>(`insert into daily_plans(profile_id, date) values ($1,'2026-12-25') returning id`, [child]);
  await db.query(`insert into daily_plan_items(plan_id, kind) values ($1,'game')`, [plan.rows[0].id]);
  await db.query(`insert into analytics_events(user_id, child_profile_id, event_name) values ($1,$2,'game_start')`, [user, child]);
}

/** База з двома акаунтами, A і B, ще без дітей. */
export async function createTestDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create role anon; create role authenticated;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    -- як у Supabase: нову функцію за замовчуванням можуть викликати всі, заборона має бути в міграції
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  for (const f of Object.keys(SQL).sort()) await db.exec(SQL[f]);
  await db.exec(`grant select, insert, update, delete on all tables in schema public to authenticated;
                 grant select on all tables in schema public to anon;`);
  await db.exec(`insert into skills(id, subject, strand, title, grade_band) values ('s1','math','x','x','L0')`);
  await db.exec(`insert into auth.users(id) values ('${A}'), ('${B}')`);
  return db;
}
