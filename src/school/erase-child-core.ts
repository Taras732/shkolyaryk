import { CHILD_PREFIXES, COLORING_PREFIX, NO_CHILD_IDS, SHARED_KEYS, type SharedKind } from './storage-keys';

/** Чиста логіка: стерти з пристрою все про одну дитину й не дати відкритому екрану записати її назад. */

export type ChildStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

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

/**
 * Чи можна писати дані цієї дитини: вона є в якомусь списку дітей на пристрої. Без жодного списку
 * (сховище щойно очищене) дозволяємо: краще зберегти зайве, ніж загубити прогрес.
 */
export function childExists(st: ChildStorage, id: string): boolean {
  if (NO_CHILD_IDS.includes(id)) return true;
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
