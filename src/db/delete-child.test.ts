// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { A, B, CHILD_A, CHILD_B, as, createTestDb, seedChild } from './test-db';

/** Видалення дитини й акаунта в базі: міграції 0002 і 0007 на справжньому Postgres у памʼяті. */

const SISTER = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab';
/** Довідники: однакові для всіх, про людей там нічого немає. */
const DICTIONARIES = ['skills', 'skill_prerequisites', 'offline_tasks'];

let db: PGlite;

beforeAll(async () => { db = await createTestDb(); }, 60_000);

beforeEach(async () => {
  await db.exec(`RESET ROLE; truncate auth.users cascade; insert into auth.users(id) values ('${A}'), ('${B}')`);
  await seedChild(db, A, CHILD_A, 'Перша');
  await seedChild(db, A, SISTER, 'Сестра');
  await seedChild(db, B, CHILD_B, 'Чужа');
  for (const [user, child] of [[A, CHILD_A], [A, SISTER], [B, CHILD_B]]) {
    await as(db, user);
    await event(user, child, 'child_select', { childId: child });
  }
  for (const user of [A, B]) {
    await as(db, user);
    await event(user, null, 'app_open');
  }
});

function event(user: string, child: string | null, name = 'game_start', metadata: object = {}) {
  return db.query(
    `insert into analytics_events(user_id, child_profile_id, event_name, metadata) values ($1,$2,$3,$4)`,
    [user, child, name, JSON.stringify(metadata)],
  );
}

/** Скільки рядків у кожній таблиці, крім довідників. Повз правила доступу. Таблиці беремо з самої бази. */
async function rows(where = 'true'): Promise<Record<string, number>> {
  await db.exec('RESET ROLE');
  const tables = await db.query<{ t: string }>(
    `select tablename as t from pg_tables where schemaname = 'public' and tablename <> all($1) order by 1`, [DICTIONARIES]);
  const out: Record<string, number> = {};
  for (const { t } of tables.rows) {
    out[t] = (await db.query<{ n: number }>(`select count(*)::int as n from ${t} x where ${where}`)).rows[0].n;
  }
  return out;
}
/** Таблиці, де хоч в одному полі хоч одного рядка є цей id. */
async function mentions(id: string): Promise<string[]> {
  return Object.entries(await rows(`x::text like '%${id}%'`)).filter(([, n]) => n > 0).map(([t]) => t);
}

const PER_CHILD = { profiles: 1, progress: 1, attempts: 1, skill_mastery: 1, daily_plans: 1, daily_plan_items: 1, analytics_events: 2 };
/** Стільки рядків має бути, коли в базі `kids` дітей і `accounts` акаунтів (в акаунта одна подія без дитини). */
const expected = (kids: number, accounts: number) =>
  Object.fromEntries(Object.entries(PER_CHILD).map(([t, n]) => [t, n * kids + (t === 'analytics_events' ? accounts : 0)]));

describe('delete_child', () => {
  it('тест бачить усі таблиці: до видалення дитина є скрізь', async () => {
    expect(await rows()).toEqual(expected(3, 2));
  });

  it('своя дитина стерта скрізь, сестра й чужа родина цілі', async () => {
    await as(db, A);
    await db.query('select delete_child($1)', [CHILD_A]);
    expect(await mentions(CHILD_A)).toEqual([]);
    expect(await rows()).toEqual(expected(2, 2));
    expect(await mentions(SISTER)).toEqual(await mentions(CHILD_B));
  });

  it('повтор і невідомий id — не помилка, нічого більше не зникає', async () => {
    await as(db, A);
    await db.query('select delete_child($1)', [CHILD_A]);
    await db.query('select delete_child($1)', [CHILD_A]);
    await db.query(`select delete_child('cccccccc-cccc-cccc-cccc-cccccccccccc')`);
    await db.query('select delete_child(null)');
    expect(await rows()).toEqual(expected(2, 2));
  });

  it('профіль уже видалили старим способом: повтор дочищає події, що лишились', async () => {
    await as(db, A);
    await db.query('delete from profiles where id = $1', [CHILD_A]);
    expect(await mentions(CHILD_A)).toEqual(['analytics_events']);
    await as(db, A);
    await db.query('select delete_child($1)', [CHILD_A]);
    expect(await mentions(CHILD_A)).toEqual([]);
  });

  it('чужу дитину стерти не можна, і відповідь така сама, як для невідомої', async () => {
    await as(db, B);
    const foreign = await db.query('select delete_child($1) as r', [CHILD_A]);
    const unknown = await db.query(`select delete_child('cccccccc-cccc-cccc-cccc-cccccccccccc') as r`);
    expect(foreign.rows).toEqual(unknown.rows);
    expect(await rows()).toEqual(expected(3, 2));
  });

  it('без входу не можна, навіть якщо роль чомусь є', async () => {
    await as(db, null);
    await expect(db.query('select delete_child($1)', [CHILD_A])).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('select is_own_child($1)', [CHILD_A])).rejects.toMatchObject({ code: '42501' });
    await db.exec('RESET ROLE; SET ROLE authenticated');
    await expect(db.query('select delete_child($1)', [CHILD_A])).rejects.toThrow('not_authenticated');
    expect(await rows()).toEqual(expected(3, 2));
  });

  it('функції не довіряють search_path того, хто викликає', async () => {
    await db.exec('RESET ROLE');
    const r = await db.query<{ proname: string; cfg: string[]; def: boolean }>(
      `select proname, proconfig as cfg, prosecdef as def from pg_proc where proname in ('delete_child','is_own_child') order by 1`);
    expect(r.rows).toEqual([
      { proname: 'delete_child', cfg: ['search_path=""'], def: true },
      { proname: 'is_own_child', cfg: ['search_path=""'], def: true },
    ]);
  });
});

describe('подія після видалення', () => {
  const REFUSED = { code: '42501', message: expect.stringContaining('row-level security') };

  it('про видалену дитину не зберігається, хоч id у полі, хоч у metadata', async () => {
    await as(db, A);
    await db.query('select delete_child($1)', [CHILD_A]);
    await expect(event(A, CHILD_A)).rejects.toMatchObject(REFUSED);
    await expect(event(A, null, 'child_select', { childId: CHILD_A })).rejects.toMatchObject(REFUSED);
    // так шле застосунок: повтор тієї самої події теж не проходить
    await expect(db.query(
      `insert into analytics_events(id, user_id, child_profile_id, event_name) values (gen_random_uuid(),$1,$2,'game_start')
       on conflict (id) do nothing`, [A, CHILD_A])).rejects.toMatchObject(REFUSED);
    expect(await mentions(CHILD_A)).toEqual([]);
  });

  it('без дитини і про наявну дитину — як раніше', async () => {
    await as(db, A);
    await db.query('select delete_child($1)', [CHILD_A]);
    await event(A, null, 'app_open');
    await event(A, SISTER);
    await event(A, SISTER, 'child_select', { childId: SISTER });
    expect((await rows()).analytics_events).toBe(expected(2, 2).analytics_events + 3);
  });

  it('про чужу дитину, про вигадану й від чужого імені — ні', async () => {
    await as(db, B);
    await expect(event(B, CHILD_A)).rejects.toMatchObject(REFUSED);
    await expect(event(B, 'не-uuid')).rejects.toMatchObject(REFUSED);
    await expect(event(A, CHILD_A)).rejects.toMatchObject(REFUSED);
    await expect(event(A, null)).rejects.toMatchObject(REFUSED);
  });
});

describe('delete_user_account (0002)', () => {
  it('після видалення акаунта порожні всі таблиці з його даними, інша родина ціла', async () => {
    await as(db, A);
    await db.query('select delete_user_account()');
    expect(await rows()).toEqual(expected(1, 1));
    for (const id of [A, CHILD_A, SISTER]) expect(await mentions(id), id).toEqual([]);
    expect((await db.query<{ id: string }>('select id from auth.users')).rows).toEqual([{ id: B }]);
  });

  it('токен ще живий, а акаунта вже немає: нічого нового не записати', async () => {
    await as(db, A);
    await db.query('select delete_user_account()');
    await expect(event(A, null, 'app_open')).rejects.toMatchObject({ code: '23503' });
    await expect(event(A, CHILD_A)).rejects.toMatchObject({ code: '42501' });
    await expect(db.query(
      `insert into profiles(parent_id, nickname, age_group, avatar_id) values ($1,'x','5-6','rabbit')`, [A])).rejects.toMatchObject({ code: '23503' });
    await db.query('select delete_user_account()');
    expect(await rows()).toEqual(expected(1, 1));
  });

  it('без входу не можна', async () => {
    await as(db, null);
    await expect(db.query('select delete_user_account()')).rejects.toMatchObject({ code: '42501' });
    expect(await rows()).toEqual(expected(3, 2));
  });
});
