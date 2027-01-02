import { CHILD_PREFIXES, COLORING_PREFIX, NO_CHILD_IDS, SHARED_KEYS, type SharedKind } from './storage-keys';

/** Чиста логіка: стерти з пристрою все про одну дитину й не дати відкритому екрану записати її назад. */

export type ChildStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

/** Намір стерти: дитину (`id`) або, коли `id` порожній, увесь акаунт. Більше про них тут нічого немає. */
export interface EraseIntent {
  id: string;
  /** '' — дитина без акаунта, стирати її треба лише з пристрою. */
  account: string;
  /** Видалення акаунта почав цей пристрій: якщо акаунт лишився живий, саме він знімає блок із воркера. */
  started?: boolean;
}

const INTENTS = 'shk.erase.queue.v1';
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const kindOf = (key: string): SharedKind | undefined => SHARED_KEYS.find(([re]) => re.test(key))?.[1];

function allKeys(st: ChildStorage): string[] {
  const out: string[] = [];
  for (let i = 0; i < st.length; i++) {
    const k = st.key(i);
    if (k !== null) out.push(k);
  }
  return out;
}

/** Чи є в тексті саме цей id, а не довший, у якому він лише частина. */
function mentions(text: string, id: string, part = /[A-Za-z0-9_-]/): boolean {
  for (let i = text.indexOf(id); i !== -1; i = text.indexOf(id, i + 1)) {
    const before = text[i - 1] ?? '';
    const after = text[i + id.length] ?? '';
    if (!part.test(before) && !part.test(after)) return true;
  }
  return false;
}

/** Id дітей з усіх списків на пристрої. null — жодного читабельного списку немає. */
function listedIds(st: ChildStorage): Set<string> | null {
  let found: Set<string> | null = null;
  for (const key of allKeys(st)) {
    if (kindOf(key) !== 'profiles') continue;
    try {
      const list: unknown = JSON.parse(st.getItem(key) ?? '');
      if (!Array.isArray(list)) continue;
      found ??= new Set();
      for (const p of list) if (isObject(p) && typeof p.id === 'string') found.add(p.id);
    } catch {
      // битий список нічого не доводить
    }
  }
  return found;
}

/** Кого вже вирішили стерти, але ще не скрізь стерли. */
export function readIntents(st: Pick<Storage, 'getItem'>): EraseIntent[] {
  try {
    const v: unknown = JSON.parse(st.getItem(INTENTS) ?? '[]');
    return Array.isArray(v) ? v.filter((i) => isObject(i) && typeof i.id === 'string' && typeof i.account === 'string') : [];
  } catch {
    return [];
  }
}

function writeIntents(st: ChildStorage, list: EraseIntent[]): void {
  if (list.length === 0) st.removeItem(INTENTS);
  else st.setItem(INTENTS, JSON.stringify(list));
}

const sameIntent = (a: EraseIntent, b: EraseIntent) => a.id === b.id && a.account === b.account;

/** Записати намір. false — сховище не прийняло (переповнене чи недоступне). */
export function addIntent(st: ChildStorage, { id, account, started }: EraseIntent): boolean {
  try {
    const list = readIntents(st);
    const old = list.find((i) => sameIntent(i, { id, account }));
    if (!old || (started && !old.started)) {
      writeIntents(st, [...list.filter((i) => i !== old), { id, account, ...(started ? { started } : {}) }]);
    }
    return true;
  } catch {
    return false;
  }
}

export function dropIntent(st: ChildStorage, intent: EraseIntent): void {
  writeIntents(st, readIntents(st).filter((i) => !sameIntent(i, intent)));
}

/** Чи є дитина в якомусь списку дітей на пристрої. */
export const childListed = (st: ChildStorage, id: string): boolean => listedIds(st)?.has(id) ?? false;

/**
 * Чи можна писати дані цієї дитини: її не стирають, і вона є в якомусь списку дітей на пристрої. Без жодного списку
 * (сховище щойно очищене) дозволяємо: краще зберегти зайве, ніж загубити прогрес.
 */
export function childExists(st: ChildStorage, id: string): boolean {
  if (NO_CHILD_IDS.includes(id)) return true;
  if (readIntents(st).some((i) => i.id === id)) return false;
  return listedIds(st)?.has(id) ?? true;
}

/** Спільне значення без записів цієї дитини. null — ключ більше не потрібен. */
function withoutChild(kind: SharedKind, raw: string, id: string): string | null {
  if (kind === 'active' || kind === 'device') return raw === id ? null : raw;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return mentions(raw, id) ? null : raw; // битий запис застосунок і так не прочитає
  }
  const keepItems = (keep: (x: Record<string, unknown>) => boolean) =>
    Array.isArray(v) ? v.filter((x) => !isObject(x) || keep(x)) : v;
  const keepEntries = (keep: (k: string, x: unknown) => boolean) =>
    isObject(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => keep(k, x))) : v;
  switch (kind) {
    case 'profiles':
      return JSON.stringify(keepItems((p) => p.id !== id));
    case 'queue':
      return JSON.stringify(keepItems((i) => i.profileId !== id));
    case 'analytics':
      // id буває і в самій події, і в її даних (child_select)
      return JSON.stringify(keepItems((e) => !mentions(JSON.stringify(e), id)));
    case 'progress':
    case 'byChild':
      return JSON.stringify(keepEntries((k) => k !== id));
    case 'codes':
      return JSON.stringify(keepEntries((_, c) => !isObject(c) || c.profileId !== id));
  }
}

/** Чи це власний ключ дитини. `others` — id решти дітей: довший id не плутаємо з коротшим. */
function isOwnKey(key: string, id: string, others: string[]): boolean {
  if (CHILD_PREFIXES.some((p) => key === p + id)) return true;
  if (others.some((o) => o.includes(id) && mentions(key, o, /[A-Za-z0-9-]/))) return false;
  // розмальовки і ключі, яких немає в переліку (старі версії), але в назві є id дитини
  return key.startsWith(`${COLORING_PREFIX}${id}.`) || mentions(key, id, /[A-Za-z0-9-]/);
}

/**
 * Стерти все про дитину `id`: її власні ключі й записи у спільних. Інші діти й акаунти лишаються.
 * false — якийсь ключ стерти не вдалося (решту стерто).
 */
export function eraseChild(st: ChildStorage, id: string): boolean {
  if (!id) return true;
  const others = [...(listedIds(st) ?? [])].filter((o) => o !== id);
  let ok = true;
  for (const key of allKeys(st)) {
    try {
      const kind = kindOf(key);
      if (!kind) {
        if (isOwnKey(key, id, others)) st.removeItem(key);
        continue;
      }
      const raw = st.getItem(key);
      if (raw === null) continue;
      const next = withoutChild(kind, raw, id);
      if (next === null) st.removeItem(key);
      else if (next !== raw) st.setItem(key, next);
    } catch {
      ok = false;
    }
  }
  return ok;
}

/** Діти акаунта на цьому пристрої: зі списку, а ще ті, від кого лишились тільки прогрес, черга чи відбитки. */
function accountChildren(st: ChildStorage, ownKeys: string[]): string[] {
  const mine = new Set<string>();
  const traces = new Set<string>();
  for (const key of ownKeys) {
    let v: unknown;
    try {
      v = JSON.parse(st.getItem(key) ?? '');
    } catch {
      continue;
    }
    const kind = kindOf(key);
    const items = Array.isArray(v) ? v.filter(isObject) : [];
    if (kind === 'profiles') for (const p of items) if (typeof p.id === 'string') mine.add(p.id);
    if (kind === 'queue') for (const i of items) if (typeof i.profileId === 'string') traces.add(i.profileId);
    if ((kind === 'progress' || kind === 'byChild') && isObject(v)) for (const id of Object.keys(v)) traces.add(id);
  }
  // слід дитини, яка є в чужому списку на цьому ж пристрої (інший акаунт, старий гість), — не наша
  for (const id of traces) if (!childListed(st, id)) mine.add(id);
  return [...mine];
}

/**
 * Стерти з пристрою акаунт: його дітей, його ключі, його події й наміри. Інші акаунти й старі гостьові діти
 * лишаються. false — щось стерти не вдалося.
 */
export function eraseAccount(st: ChildStorage, account: string): boolean {
  if (!account) return true;
  const ownKeys = allKeys(st).filter((k) => mentions(k, account, /[A-Za-z0-9-]/));
  let ok = true;
  const step = (f: () => void) => {
    try {
      f();
    } catch {
      ok = false;
    }
  };
  for (const id of accountChildren(st, ownKeys)) if (!eraseChild(st, id)) ok = false;
  for (const key of ownKeys) step(() => st.removeItem(key));
  step(() => writeIntents(st, readIntents(st).filter((i) => i.account !== account)));
  for (const key of allKeys(st).filter((k) => kindOf(k) === 'analytics')) {
    step(() => {
      const q: unknown = JSON.parse(st.getItem(key) ?? '[]');
      if (Array.isArray(q)) st.setItem(key, JSON.stringify(q.filter((e) => !isObject(e) || e.uid !== account)));
    });
  }
  // без жодного списку дітей запис дозволений усім (childExists), а відкрита гра стертої дитини ще може писати
  if (listedIds(st) === null) step(() => st.setItem('shk_guest_profiles', '[]'));
  return ok;
}
