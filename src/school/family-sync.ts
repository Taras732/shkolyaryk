import { HOMEWORK_API } from './homework';
import { useAuthStore } from '@/stores/useAuthStore';
import { workerAuthHeaders } from './worker-auth';

/**
 * Синхронізація прогресу дітей між пристроями сімʼї (через воркер, за токеном акаунта).
 *
 * Ігри пишуть свій прогрес у localStorage як і раніше — синхронізація їх не чіпає.
 * Вона сама помічає, які блоки змінились з минулого разу (порівнює відбиток значення),
 * надсилає лише їх з поточним часом, а назад записує блоки, свіжіші на сервері.
 */

/** Блоки стану дитини: ключ у localStorage = префікс + id профілю. */
export const BLOCKS: Record<string, string> = {
  tables: 'shk.tt.v2.',
  words: 'shk.en.v1.',
  letters: 'shk.ukl.v1.',
  enReading: 'shk.enr.v1.',
  ukReading: 'shk.ukr.v1.',
  plan: 'shk.plan.v1.',
  rewards: 'shk.rewards.v1.',
  log: 'shk.log.v1.',
  activity: 'shk_activity_',
  check: 'shk.check.v1.',
  // 11.10: навчальне ядро без Supabase (db.ts) — результат тесту на рівень і план дня
  place: 'shk.place.v1.',
  day: 'shk.day.v1.',
  // 11.10: дошкілля й англійська — щоб друг, город і прогрес були однакові на всіх пристроях
  enTopics: 'shk.ent.v1.',
  enBuild: 'shk.enb.v1.',
  ukSyllables: 'shk.uks.v1.',
  syllableBuild: 'shk.sb.v1.',
  autoplan: 'shk.autoplan.v1.',
  pet: 'shk.pet.v1.',
  petChoice: 'shk.pet.choice.v1.',
  garden: 'shk.garden.v1.',
  wardrobe: 'shk.wardrobe.v1.',
  outfit: 'shk.outfit.v1.',
  album: 'shk.album.v1.',
  pysanky: 'shk.pysanky.v1.',
  hut: 'shk.hut.v1.',
  placementDone: 'shk_placement_done_',
};

const GUEST_PROFILES = 'shk_guest_profiles';
const GUEST_PROGRESS = 'shk_guest_progress';
const META = 'shk.sync.meta.v1';
/** Час (`at`) кожного блоку, який пристрій уже бачив на сервері: щоб упізнати застарілу відповідь. */
const SEEN = 'shk.sync.at.v1';

interface Block {
  data: string;
  at: number;
}
type States = Record<string, Record<string, Block>>;
interface Profile {
  id: string;
  [k: string]: unknown;
}

const get = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // переповнене сховище — блок не оновиться, наступна синхронізація спробує знову
  }
};

/** Короткий відбиток рядка (djb2) — щоб помітити зміну, не зберігаючи копію даних. */
export function fingerprint(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}:${h >>> 0}`;
}

type Meta<T = string> = Record<string, Record<string, T>>;
/** Відбитки окремо для кожного акаунта: у новому акаунті перша синхронізація шле все, що є на пристрої. */
const metaKey = (account: string) => (account ? `${META}:${account}` : META);
const parseMeta = <T = string>(raw: string | null): Meta<T> => {
  try {
    return JSON.parse(raw ?? '{}');
  } catch {
    return {};
  }
};
const readMeta = (account: string): Meta => parseMeta(get(metaKey(account)));

function guestProfiles(): Profile[] {
  try {
    return JSON.parse(get(GUEST_PROFILES) ?? '[]');
  } catch {
    return [];
  }
}

function guestProgress(): Record<string, unknown> {
  try {
    return JSON.parse(get(GUEST_PROGRESS) ?? '{}');
  } catch {
    return {};
  }
}

/** Поточні значення блоків дитини (рядки як є в localStorage). */
function readBlocks(pid: string, isGuest: boolean): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, prefix] of Object.entries(BLOCKS)) {
    const v = get(prefix + pid);
    if (v !== null) out[name] = v;
  }
  // рівні ігор і остання спроба (від цього залежить «Після школи»): у гостя — у спільному обʼєкті
  if (isGuest) {
    const p = guestProgress()[pid];
    if (p) out.progress = JSON.stringify(p);
  }
  return out;
}

function writeBlock(pid: string, name: string, data: string) {
  if (name === 'progress') {
    const all = guestProgress();
    try {
      all[pid] = JSON.parse(data);
      set(GUEST_PROGRESS, JSON.stringify(all));
    } catch {
      // битий блок не пишемо
    }
    return;
  }
  const prefix = BLOCKS[name];
  if (prefix) set(prefix + pid, data);
}

/**
 * Підготувати відправку: змінені з минулої синхронізації блоки — з часом «зараз».
 * Пусті ключі не шлемо: новий пристрій з порожнім прогресом не затре сервер.
 */
export function collectChanges(profileIds: string[], isGuest: boolean, now: number, account = ''): States {
  const meta = readMeta(account);
  // Перша синхронізація під акаунтом: блоки, які не змінились з останньої синхронізації старим
  // способом, шлемо з часом 0 — вони заповнять лише порожні місця на сервері, але не затруть
  // свіжіший прогрес з іншого пристрою.
  const legacy = account && get(metaKey(account)) === null ? parseMeta(get(META)) : {};
  const states: States = {};
  for (const pid of profileIds) {
    for (const [name, data] of Object.entries(readBlocks(pid, isGuest))) {
      const fp = fingerprint(data);
      if (meta[pid]?.[name] === fp) continue;
      (states[pid] ??= {})[name] = { data, at: legacy[pid]?.[name] === fp ? 0 : now };
    }
  }
  return states;
}

/**
 * Застосувати документ сімʼї: свіжіші на сервері блоки записати локально. Повертає, чи щось змінилось.
 * `sent` — що саме щойно відправили. Локальний блок, якого сервер ще не бачив (гру завершено, поки йшов
 * запит) або який новіший за відповідь (KV віддає застаріле), не затираємо: піде наступним запитом.
 */
export function applyDoc(doc: { profiles: Profile[]; states: States }, isGuest: boolean, account = '', sent?: States): boolean {
  const meta = readMeta(account);
  const seenKey = account ? `${SEEN}:${account}` : SEEN;
  const seen = parseMeta<number>(get(seenKey));
  let changed = false;
  if (isGuest && doc.profiles.length > 0) {
    const local = guestProfiles();
    const ids = new Set(local.map((p) => p.id));
    const merged = [...local, ...doc.profiles.filter((p) => !ids.has(p.id))];
    if (merged.length !== local.length) {
      set(GUEST_PROFILES, JSON.stringify(merged));
      changed = true;
    }
  }
  for (const [pid, blocks] of Object.entries(doc.states)) {
    const local = readBlocks(pid, isGuest);
    for (const [name, b] of Object.entries(blocks)) {
      // рівні ігор під акаунтом живуть у Supabase; цей блок є лише у старому гостьовому документі
      if (name === 'progress' && !isGuest) continue;
      const fp = fingerprint(b.data);
      const mine = local[name];
      if (sent && name !== 'log' && mine !== undefined && mine !== b.data) {
        const was = sent[pid]?.[name];
        const known = was ? was.data === mine : meta[pid]?.[name] === fingerprint(mine);
        if (!known || b.at < (seen[pid]?.[name] ?? 0)) {
          delete meta[pid]?.[name];
          continue;
        }
      }
      // журнал ігор — джерело засвоєння: записи з двох пристроїв обʼєднуємо, а не затираємо.
      // Обʼєднане відрізняється від серверного → наступна синхронізація віддасть його назад.
      const data = name === 'log' && local.log ? mergeLogs(local.log, b.data) : b.data;
      if (local[name] !== data) {
        writeBlock(pid, name, data);
        changed = true;
      }
      (meta[pid] ??= {})[name] = fp;
      (seen[pid] ??= {})[name] = b.at;
    }
  }
  set(metaKey(account), JSON.stringify(meta));
  set(seenKey, JSON.stringify(seen));
  return changed;
}

const LOG_MAX = 1000;

/** Обʼєднати два журнали ігор: без дублів (час + гра), за часом, не довше LOG_MAX. */
export function mergeLogs(a: string, b: string): string {
  try {
    const all = [...(JSON.parse(a) as { at: number; gameId: string }[]), ...(JSON.parse(b) as { at: number; gameId: string }[])];
    const seen = new Set<string>();
    const out = all
      .sort((x, y) => x.at - y.at)
      .filter((e) => {
        const k = `${e.at}|${e.gameId}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    return JSON.stringify(out.slice(-LOG_MAX));
  } catch {
    return b;
  }
}

const STATUS = 'shk.sync.status.v1';

/** Остання спроба синхронізації — щоб збій не був мовчазним (сторінка «Сімʼя»). */
export interface SyncStatus {
  at: number;
  ok: boolean;
  error?: string;
}

function saveStatus(st: SyncStatus) {
  set(STATUS, JSON.stringify(st));
}

export function readSyncStatus(): SyncStatus | null {
  try {
    return JSON.parse(get(STATUS) ?? 'null') as SyncStatus | null;
  } catch {
    return null;
  }
}

let running: Promise<boolean> | null = null;

/**
 * Синхронізувати зараз. `profileIds` — діти, яких знає застосунок (у гостя додаються
 * ще й локальні гостьові профілі). true — локальні дані оновились із сервера (треба перечитати стор).
 */
export function syncFamily(isGuest: boolean, profileIds: string[] = []): Promise<boolean> {
  if (running) return running;
  running = (async () => {
    const auth = workerAuthHeaders();
    if (!HOMEWORK_API || !auth) return false;
    const account = useAuthStore.getState().session?.user?.id ?? '';
    const profiles = guestProfiles();
    const ids = new Set([...profileIds, ...(isGuest ? profiles.map((p) => p.id) : [])]);
    // під акаунтом без відомих дітей (профілі ще не завантажились) — не синхронізуємо:
    // інакше порожня синхронізація збереже відбитки акаунта (зламає перший перенос з часом 0)
    // і затре локальний прогрес серверним, не відправивши його
    if (!isGuest && ids.size === 0) return false;
    try {
      const body = { profiles: isGuest ? profiles : undefined, states: collectChanges([...ids], isGuest, Date.now(), account) };
      const res = await fetch(`${HOMEWORK_API.replace(/\/$/, '')}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        saveStatus({ at: Date.now(), ok: false, error: res.status === 401 ? 'потрібно увійти знову' : `сервер відповів ${res.status}` });
        return false;
      }
      const changed = applyDoc(await res.json(), isGuest, account, body.states);
      saveStatus({ at: Date.now(), ok: true });
      return changed;
    } catch {
      saveStatus({ at: Date.now(), ok: false, error: 'немає звʼязку' });
      return false;
    }
  })().finally(() => {
    running = null;
  });
  return running;
}
