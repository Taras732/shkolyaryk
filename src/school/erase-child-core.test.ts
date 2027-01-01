import { describe, expect, it } from 'vitest';
import { addIntent, childExists, dropIntent, eraseAccount, eraseChild, readIntents } from './erase-child-core';
import { CHILD_PREFIXES, SHARED_KEYS } from './storage-keys';
import { memoryStorage } from './test-storage';

const KID = '7d0c2f0e-1111-4a4a-8b8b-000000000001';
const SIS = '7d0c2f0e-1111-4a4a-8b8b-000000000002';

/** Усі місця, де пристрій тримає дані про цих дітей. */
function fill(ids: string[], account = 'acc-a'): Map<string, string> {
  const mem = new Map<string, string>();
  const json = (k: string, v: unknown) => mem.set(k, JSON.stringify(v));
  const byId = <T,>(f: (id: string) => T) => Object.fromEntries(ids.map((id) => [id, f(id)]));
  for (const id of ids) {
    for (const p of CHILD_PREFIXES) mem.set(p === 'shk.coloring.v1.' ? `${p}${id}.cat` : p + id, `"${p}"`);
    mem.set(`shk.coloring.v1.${id}.house`, '{}');
    mem.set(`shk.forgotten.v0.${id}`, '1'); // ключ старої версії, якого вже немає в коді
  }
  for (const who of ['shk_guest', `shk_user_${account}`]) {
    json(`${who}_profiles`, ids.map((id) => ({ id, nickname: 'Тест' })));
    json(`${who}_progress`, byId(() => ({ compare: { stars: 3 } })));
    mem.set(`${who}_active_profile_id`, ids[0]);
  }
  json(`shk_sync_queue_${account}`, ids.flatMap((id) => [
    { id: `c-${id.slice(-3)}`, type: 'create_profile', profileId: id, payload: {} },
    { id: `u-${id.slice(-3)}`, type: 'update_progress', profileId: id, payload: {} },
  ]));
  for (const k of ['shk.sync.meta.v1', `shk.sync.meta.v1:${account}`, 'shk.sync.at.v1', `shk.sync.at.v1:${account}`]) json(k, byId(() => ({ log: 1 })));
  json('shk.codes.v1', Object.fromEntries(ids.map((id, i) => [`00000${i}`, { profileId: id, until: 1 }])));
  mem.set('shk.deviceChild', ids[0]);
  json('shk.analytics.queue.v1', [
    { id: 'e0', name: 'app_open', childId: null, props: {} },
    ...ids.flatMap((id, i) => [
      { id: `e${i}a`, name: 'game_start', childId: id, props: {} },
      { id: `e${i}b`, name: 'child_select', childId: null, props: { childId: id } },
    ]),
  ]);
  mem.set('shk_install_id', 'device-1');
  mem.set('shk.role', 'parent');
  return mem;
}
const json = (mem: Map<string, string>, k: string) => JSON.parse(mem.get(k)!);

describe('стерти дитину з пристрою', () => {
  it('після видалення її id немає в жодному ключі й у жодному значенні', () => {
    const mem = fill([KID, SIS]);
    // приклад справді заповнює кожне спільне місце з переліку
    for (const [re] of SHARED_KEYS) expect([...mem.keys()].some((k) => re.test(k)), String(re)).toBe(true);
    expect(eraseChild(memoryStorage(mem), KID)).toBe(true);
    expect([...mem].filter(([k, v]) => k.includes(KID) || v.includes(KID))).toEqual([]);
  });

  it('сестра й спільні дані лишаються такими самими', () => {
    const mem = fill([KID, SIS]);
    const before = new Map(mem);
    eraseChild(memoryStorage(mem), KID);
    for (const [k, v] of before) if (k.includes(SIS)) expect(mem.get(k), k).toBe(v);
    expect(json(mem, 'shk_user_acc-a_profiles')).toEqual([{ id: SIS, nickname: 'Тест' }]);
    expect(json(mem, 'shk_user_acc-a_progress')).toEqual({ [SIS]: { compare: { stars: 3 } } });
    expect(json(mem, 'shk_sync_queue_acc-a').map((i: { profileId: string }) => i.profileId)).toEqual([SIS, SIS]);
    expect(Object.keys(json(mem, 'shk.sync.meta.v1:acc-a'))).toEqual([SIS]);
    expect(Object.keys(json(mem, 'shk.codes.v1'))).toEqual(['000001']);
    expect(json(mem, 'shk.analytics.queue.v1').map((e: { id: string }) => e.id)).toEqual(['e0', 'e1a', 'e1b']);
    expect(mem.get('shk_install_id')).toBe('device-1');
    expect(mem.get('shk.role')).toBe('parent');
  });

  it('видаляють іншу дитину: активна дитина й дитина пристрою не скидаються', () => {
    const mem = fill([KID, SIS]);
    eraseChild(memoryStorage(mem), SIS);
    expect(mem.get('shk_user_acc-a_active_profile_id')).toBe(KID);
    expect(mem.get('shk.deviceChild')).toBe(KID);
  });

  it('дані іншого акаунта на цьому ж пристрої не зачеплені', () => {
    const mem = new Map([...fill([SIS], 'acc-b'), ...fill([KID], 'acc-a')]);
    const other = [...mem].filter(([k]) => k.includes('acc-b'));
    expect(other.length).toBeGreaterThan(4);
    eraseChild(memoryStorage(mem), KID);
    for (const [k, v] of other) expect(mem.get(k), k).toBe(v);
  });

  it.each(['k10', 'k1-2', 'k1_2', 'xk1'])('id «k1» — частина id «%s»: друга дитина ціла', (other) => {
    const mem = fill(['k1', other]);
    const alone = fill([other]);
    eraseChild(memoryStorage(mem), 'k1');
    for (const k of alone.keys()) expect(mem.has(k) || /active_profile_id$|deviceChild$/.test(k), k).toBe(true);
    expect([...mem.keys()].filter((k) => k.endsWith('.k1') || k.endsWith('_k1') || k.includes('.k1.'))).toEqual([]);
    expect(json(mem, 'shk_guest_profiles').map((p: { id: string }) => p.id)).toEqual([other]);
    expect(json(mem, 'shk.analytics.queue.v1')).toHaveLength(3);
  });

  it('битий спільний запис із цією дитиною прибирається, без неї — лишається', () => {
    const mem = new Map([['shk_guest_progress', `{"${KID}":{`], ['shk_user_a_progress', '{"oops']]);
    eraseChild(memoryStorage(mem), KID);
    expect([...mem.keys()]).toEqual(['shk_user_a_progress']);
  });

  it('повтор безпечний, невідомий чи порожній id нічого не чіпає', () => {
    const mem = fill([KID, SIS]);
    eraseChild(memoryStorage(mem), KID);
    const once = [...mem];
    eraseChild(memoryStorage(mem), KID);
    eraseChild(memoryStorage(mem), 'немає-такої');
    eraseChild(memoryStorage(mem), '');
    expect([...mem]).toEqual(once);
  });

  it('один ключ не піддався: решту стерто, відповідь — «не все»', () => {
    const mem = fill([KID]);
    const st = memoryStorage(mem);
    const stuck = `shk.tt.v2.${KID}`;
    const bad = { ...st, get length() { return mem.size; }, removeItem: (k: string) => { if (k === stuck) throw new Error('ні'); mem.delete(k); } };
    expect(eraseChild(bad, KID)).toBe(false);
    expect([...mem].filter(([k, v]) => k.includes(KID) || v.includes(KID)).map(([k]) => k)).toEqual([stuck]);
  });
});

describe('чи є дитина на пристрої', () => {
  it('є в будь-якому списку — є; видалена остання — немає; без списків — дозволяємо', () => {
    const mem = fill([KID]);
    const st = memoryStorage(mem);
    expect(childExists(st, KID)).toBe(true);
    eraseChild(st, KID);
    expect(childExists(st, KID)).toBe(false);
    expect(childExists(st, 'guest')).toBe(true); // дитину ще не обрано
    expect(childExists(memoryStorage(), KID)).toBe(true);
  });
});

describe('черга стирання', () => {
  it('намір не двоїться, стирання дитини його не чіпає, а запис про неї вже заборонено', () => {
    const mem = fill([KID, SIS]);
    const st = memoryStorage(mem);
    addIntent(st, { id: KID, account: 'acc-a' });
    addIntent(st, { id: KID, account: 'acc-a' });
    expect(childExists(st, KID)).toBe(false); // хоча в списку вона ще є
    expect(childExists(st, SIS)).toBe(true);
    eraseChild(st, KID);
    expect(readIntents(st)).toEqual([{ id: KID, account: 'acc-a' }]);
    dropIntent(st, { id: KID, account: 'acc-a' });
    expect(mem.has('shk.erase.queue.v1')).toBe(false);
  });

  it('битий запис черги нічого не ламає', () => {
    for (const raw of ['{', '{"id":1}', '[null,{"id":1},"x"]']) expect(readIntents(memoryStorage(new Map([['shk.erase.queue.v1', raw]])))).toEqual([]);
  });
});

describe('стерти акаунт з пристрою', () => {
  it('немає ні його дітей, ні його ключів; акаунт з довшим номером цілий', () => {
    const mem = fill([KID], 'acc-a');
    for (const k of [...mem.keys()].filter((k) => k.startsWith('shk_guest'))) mem.delete(k);
    for (const [k, v] of fill([SIS], 'acc-a2')) if (k.includes('acc-a2') || k.includes(SIS)) mem.set(k, v);
    const others = [...mem].filter(([k]) => k.includes('acc-a2') || k.includes(SIS));
    expect(eraseAccount(memoryStorage(mem), 'acc-a')).toBe(true);
    expect([...mem].filter(([k, v]) => /acc-a(?!2)/.test(k) || k.includes(KID) || v.includes(KID))).toEqual([]);
    for (const [k, v] of others) expect(mem.get(k), k).toBe(v);
  });

  it('дитини вже немає в списку, але є її відбитки: стерто і її', () => {
    const mem = new Map([['shk_user_a_profiles', '[]'], ['shk.sync.meta.v1:a', `{"${KID}":{}}`], [`shk.tt.v2.${KID}`, '1']]);
    eraseAccount(memoryStorage(mem), 'a');
    expect([...mem]).toEqual([['shk_guest_profiles', '[]']]);
  });

  it('слід дитини, яка є в чужому списку на цьому пристрої, її не стирає', () => {
    const mem = new Map([['shk_guest_profiles', `[{"id":"${SIS}"}]`], ['shk.sync.meta.v1:a', `{"${SIS}":{}}`], [`shk.tt.v2.${SIS}`, '1']]);
    eraseAccount(memoryStorage(mem), 'a');
    expect(mem.get(`shk.tt.v2.${SIS}`)).toBe('1');
  });

  it('останній список зник: стерту дитину відкрита гра однаково не запише', () => {
    const mem = fill([KID]);
    for (const k of [...mem.keys()].filter((k) => k.startsWith('shk_guest'))) mem.delete(k);
    const st = memoryStorage(mem);
    eraseAccount(st, 'acc-a');
    expect(childExists(st, KID)).toBe(false);
  });
});
