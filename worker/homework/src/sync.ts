import { z } from 'zod';
import { readDeleted } from './erased';

/**
 * Синхронізація прогресу між пристроями сім'ї. Доступ — токен акаунта Supabase.
 *
 * Один документ на акаунт (`sync:v1:<sub>`): профілі дітей + стан кожної дитини по блоках
 * (таблиця множення, словник, нагороди…). Конфлікт — перемагає свіжіший блок:
 * дитина грає з одного пристрою за раз, тож для сім'ї цього досить.
 */

export interface SyncEnv {
  REPORTS: KVNamespace;
  /** sub акаунта, якому належить старий спільний документ `sync:v1`; порожнє — міграції нема. */
  LEGACY_FAMILY_ACCOUNT?: string;
}

const LEGACY_KEY = 'sync:v1';
const keyOf = (account: string) => `sync:v1:${account}`;
/** Ліміт на блок — щоб випадковий великий запис не роздув документ сім'ї. */
const MAX_BLOCK = 300_000;

const Block = z.object({ data: z.string().max(MAX_BLOCK), at: z.number() });
const Profile = z.object({ id: z.string().max(64) }).passthrough();

export const SyncBody = z.object({
  profiles: z.array(Profile).max(20).optional(),
  states: z.record(z.string().max(64), z.record(z.string().max(40), Block)),
});

export interface SyncDoc {
  profiles: z.infer<typeof Profile>[];
  states: Record<string, Record<string, { data: string; at: number }>>;
  /** Старий спільний документ уже влито (один раз). */
  legacy?: boolean;
  /** Id видалених дітей: пристрої, побачивши їх тут, стирають дитину в себе. Немає — нікого не видаляли. */
  deleted?: string[];
}

/** Документ без видалених дітей. Сам список лишається в документі. */
function withoutDeleted(doc: SyncDoc, deleted: string[]): SyncDoc {
  const gone = new Set([...(doc.deleted ?? []), ...deleted]);
  if (gone.size === 0) return doc;
  return {
    ...doc,
    profiles: doc.profiles.filter((p) => !gone.has(p.id)),
    states: Object.fromEntries(Object.entries(doc.states).filter(([id]) => !gone.has(id))),
    deleted: [...gone],
  };
}

export async function readDoc(env: SyncEnv, account: string): Promise<SyncDoc> {
  const [own, marked] = await Promise.all([env.REPORTS.get(keyOf(account), 'json') as Promise<SyncDoc | null>, readDeleted(env, account)]);
  const deleted = [...(own?.deleted ?? []), ...marked];
  // одноразова міграція: старий спільний документ дістається лише вказаному акаунту, старий ключ лишається.
  // Власний документ міг зʼявитись раніше, ніж вписали змінну: тоді старе вливаємо під нього (свіжіше перемагає).
  if (!own?.legacy && env.LEGACY_FAMILY_ACCOUNT && env.LEGACY_FAMILY_ACCOUNT === account) {
    const old = (await env.REPORTS.get(LEGACY_KEY, 'json')) as SyncDoc | null;
    if (old) return withoutDeleted({ ...(own ? mergeDoc(old, own) : old), legacy: true }, deleted);
  }
  return withoutDeleted(own ?? { profiles: [], states: {} }, deleted);
}

export function mergeDoc(doc: SyncDoc, body: z.infer<typeof SyncBody>): SyncDoc {
  const gone = new Set(doc.deleted ?? []);
  const profiles = [...doc.profiles];
  for (const p of body.profiles ?? []) {
    if (gone.has(p.id)) continue;
    const i = profiles.findIndex((x) => x.id === p.id);
    if (i === -1) profiles.push(p);
    else profiles[i] = { ...profiles[i], ...p };
  }
  const states: SyncDoc['states'] = { ...doc.states };
  for (const [pid, blocks] of Object.entries(body.states)) {
    if (gone.has(pid)) continue;
    const cur = { ...(states[pid] ?? {}) };
    for (const [k, b] of Object.entries(blocks)) if (!cur[k] || b.at > cur[k].at) cur[k] = b;
    states[pid] = cur;
  }
  return { ...doc, profiles: profiles.slice(0, 20), states };
}

export async function sync(env: SyncEnv, account: string, body: z.infer<typeof SyncBody>): Promise<SyncDoc> {
  const merged = mergeDoc(await readDoc(env, account), body);
  await env.REPORTS.put(keyOf(account), JSON.stringify(merged));
  return merged;
}

/** Ключі з документами акаунта: власний і, якщо старий спільний документ належить цьому акаунту, ще й він. */
export const syncKeys = (env: SyncEnv, account: string): string[] => [
  keyOf(account),
  ...(env.LEGACY_FAMILY_ACCOUNT && env.LEGACY_FAMILY_ACCOUNT === account ? [LEGACY_KEY] : []),
];

/** Прибрати видалених дітей з документів акаунта. Без змін — не пишемо, щоб не зачепити свіжий прогрес решти. */
export async function eraseFromDocs(env: SyncEnv, account: string, deleted: string[]): Promise<void> {
  for (const key of syncKeys(env, account)) {
    const doc = (await env.REPORTS.get(key, 'json')) as SyncDoc | null;
    if (!doc) continue;
    const next = JSON.stringify(withoutDeleted(doc, deleted));
    if (next !== JSON.stringify(doc)) await env.REPORTS.put(key, next);
  }
}
