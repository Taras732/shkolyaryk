/**
 * Позначки про стерте, щоб пізній запит з іншого пристрою не повернув дитину чи акаунт.
 * Тут лише випадкові номери, без імен. Ключі:
 *   `deleted:<акаунт>` — id видалених дітей, доки живий акаунт; після його видалення ще 90 діб (є ще й у документі сім'ї, звідти його бачать пристрої).
 *     Окремий ключ, бо документ сім'ї щоразу переписує /sync: запит, що йшов під час видалення, загубив би позначку.
 *   `gone:<акаунт>` — акаунт видалено; `gone:<акаунт>:<дитина>` — дитину щойно видалено. Живуть 2 доби:
 *     токен діє до години, а нічне прибирання (sweep) за цей час ще раз стирає те, що могло проскочити.
 */

export interface KvEnv {
  REPORTS: KVNamespace;
}

const GONE_TTL = 2 * 24 * 3600;
/** Скільки ще пам'ятати видалених дітей акаунта, який видалено: раптом він насправді живий. */
const DELETED_TTL = 90 * 24 * 3600;
const deletedKey = (account: string) => `deleted:${account}`;
const goneKey = (account: string, child?: string) => (child === undefined ? `gone:${account}` : `gone:${account}:${child}`);

export async function readDeleted(env: KvEnv, account: string): Promise<string[]> {
  return ((await env.REPORTS.get(deletedKey(account), 'json')) as string[] | null) ?? [];
}

/** Додати дитину до видалених. Повертає весь список. */
export async function addDeleted(env: KvEnv, account: string, child: string): Promise<string[]> {
  const list = await readDeleted(env, account);
  if (list.includes(child)) return list;
  const next = [...list, child];
  await env.REPORTS.put(deletedKey(account), JSON.stringify(next));
  return next;
}

/** Список видалених дітей не стираємо, а дочасуємо (`expire`) чи знову робимо безстроковим. */
export async function keepDeleted(env: KvEnv, account: string, expire: boolean): Promise<void> {
  const list = await readDeleted(env, account);
  if (list.length) await env.REPORTS.put(deletedKey(account), JSON.stringify(list), expire ? { expirationTtl: DELETED_TTL } : undefined);
}

export async function isAccountGone(env: KvEnv, account: string): Promise<boolean> {
  return (await env.REPORTS.get(goneKey(account))) !== null;
}

export async function markGone(env: KvEnv, account: string, child?: string): Promise<void> {
  await env.REPORTS.put(goneKey(account, child), '1', { expirationTtl: GONE_TTL });
}

export async function unmarkGone(env: KvEnv, account: string): Promise<void> {
  await env.REPORTS.delete(goneKey(account));
}

/** Кого стирали за останні 2 доби. Акаунт — uuid без двокрапок, тож перша двокрапка відділяє дитину. */
export async function recentlyGone(env: KvEnv): Promise<{ account: string; child?: string }[]> {
  return (await listKeys(env, 'gone:')).map((k) => {
    const rest = k.slice('gone:'.length);
    const i = rest.indexOf(':');
    return i === -1 ? { account: rest } : { account: rest.slice(0, i), child: rest.slice(i + 1) };
  });
}

/** Усі ключі з префіксом: KV віддає їх сторінками до 1000. */
export async function listKeys(env: KvEnv, prefix: string): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  do {
    const page: KVNamespaceListResult<unknown> = await env.REPORTS.list({ prefix, cursor });
    for (const k of page.keys) out.push(k.name);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return out;
}

/** KV дозволяє 1000 дій на один запит до воркера. Лишаємо запас на читання й позначки. */
const MAX_DELETES = 900;

/** Стерти ключі. Забагато за один раз — стираємо скільки можна й кидаємо помилку: повтор дотре решту. */
export async function removeKeys(env: KvEnv, keys: string[]): Promise<void> {
  await Promise.all(keys.slice(0, MAX_DELETES).map((k) => env.REPORTS.delete(k)));
  if (keys.length > MAX_DELETES) throw new Error('more keys left');
}
