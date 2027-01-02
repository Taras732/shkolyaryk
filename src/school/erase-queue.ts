import { supabase } from '@/utils/supabase';
import { storedSession, useAuthStore } from '@/stores/useAuthStore';
import { sendingDone, useProfileStore } from '@/stores/useProfileStore';
import { addIntent, dropIntent, eraseAccount, eraseChild, readIntents, type EraseIntent } from './erase-child-core';
import { HOMEWORK_API } from './homework';
import { workerAuthHeaders } from './worker-auth';

/**
 * Довести видалення до кінця: пристрій, база, воркер. Намір лежить у `shk.erase.queue.v1`, доки не
 * підтвердили всі; усі кроки можна повторювати. Сюди приходять при вході, поверненні мережі й синхронізації.
 */

/** Без межі одне зависле зʼєднання тримало б вікно «Видаляємо» і решту черги. Намір лишається, повторимо. */
const LIMIT_MS = 30_000;

async function within<T>(p: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('немає відповіді')), LIMIT_MS); })]);
  } finally {
    clearTimeout(timer);
  }
}

/** Акаунти, стерті за цей сеанс: відповідь на запит, що почався раніше, уже нічого про них не пише. */
const erasedAccounts = new Set<string>();
export const isAccountErased = (account: string): boolean => erasedAccounts.has(account);

async function childFromDatabase({ id, account }: EraseIntent): Promise<boolean> {
  try {
    const { data: { session } } = await within(supabase.auth.getSession());
    // під чужим входом база відповіла б «гаразд» і нічого не стерла
    if (session?.user?.id !== account) return false;
    await within(sendingDone());
    const { error } = await within(supabase.rpc('delete_child', { child: id }));
    // 22P02 — id не uuid: такої дитини в базі бути не може
    return !error || error.code === '22P02';
  } catch {
    return false;
  }
}

async function fromWorker(path: '/child/delete' | '/account/delete' | '/account/restore', account: string, body: object): Promise<boolean> {
  if (!HOMEWORK_API) return true; // збірка без воркера: там нічого й немає
  const auth = workerAuthHeaders();
  if (!auth || useAuthStore.getState().session?.user?.id !== account) return false;
  try {
    const res = await within(fetch(`${HOMEWORK_API.replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify(body),
    }));
    // 503 — стерто не все, 404 — воркер ще старий: в обох випадках повторимо
    return res.ok || (path === '/account/restore' && res.status === 404); // старий воркер акаунтів не блокує
  } catch {
    return false;
  }
}

/** Прибрати акаунт з цього пристрою і вийти з нього. */
async function leaveAccount(account: string): Promise<void> {
  const current = storedSession()?.user?.id === account || useAuthStore.getState().user?.id === account;
  erasedAccounts.add(account);
  try {
    if (!eraseAccount(localStorage, account)) console.warn('Не всі дані акаунта стерто з пристрою');
  } catch (err) {
    console.warn('Сховище недоступне, дані акаунта не стерто:', err);
  }
  if (!current) return;
  useProfileStore.setState({ profiles: [], activeProfile: null, progress: {} });
  useAuthStore.setState({ user: null, session: null });
  try {
    await within(supabase.auth.signOut({ scope: 'local' }));
  } catch { /* нижче приберемо самі */ }
  // без мережі supabase-js лишає вхід на пристрої, а в ньому пошта
  if (storedSession()?.user?.id !== account) return;
  const key = (supabase.auth as unknown as { storageKey: string }).storageKey;
  for (const k of [key, `${key}-user`, `${key}-code-verifier`]) localStorage.removeItem(k);
}

/** Акаунти, які видаляють просто зараз: їхній намір розбирає eraseAccountEverywhere. */
const deleting = new Set<string>();

/**
 * Намір «стерти акаунт» лишився без відповіді (застосунок закрили, звʼязок обірвався, або воркер каже, що
 * акаунта немає). Сам акаунт тут не видаляємо: лише питаємо, чи він ще є. Немає — стираємо його з пристрою.
 * Живий, а видалення почав цей пристрій — знімаємо блок із воркера; без цього синхронізація мовчала б 2 доби.
 * Інший пристрій блоку не знімає: можливо, акаунт саме зараз видаляють.
 */
async function settleAccount({ account, started }: EraseIntent): Promise<boolean> {
  if (deleting.has(account)) return false;
  // відсутній вхід нічого не доводить (вийшли самі, сесію відкликали): не стираємо, чекаємо наступного входу
  if (storedSession()?.user?.id !== account) return false;
  try {
    const { error } = await within(supabase.auth.getUser());
    if (deleting.has(account)) return false; // поки питали, батьки натиснули «Видалити»: блок знімати вже не можна
    // акаунт живий: видалення не відбулось, батьки можуть натиснути ще раз
    if (!error) return !started || (await fromWorker('/account/restore', account, {}));
    if (error.code !== 'user_not_found') return false;
  } catch {
    return false;
  }
  await leaveAccount(account);
  return true;
}

/** Виконати один намір. true — стерто скрізь, більше нічого робити. */
export async function finishIntent(intent: EraseIntent): Promise<boolean> {
  if (!intent.id) return settleAccount(intent);
  let device = false;
  try {
    device = eraseChild(localStorage, intent.id);
  } catch { /* сховище недоступне */ }
  if (!intent.account) return device;
  const db = await childFromDatabase(intent);
  const worker = await fromWorker('/child/delete', intent.account, { id: intent.id });
  return device && db && worker;
}

let running: Promise<void> | null = null;

/**
 * Пройти чергу один раз. По одному: воркер дописує видалених в один список, і два запити разом
 * загубили б чийсь запис. Намір, доданий під час проходу, теж буде виконано.
 */
export function finishErasing(): Promise<void> {
  if (running) return running;
  const next = (tried: EraseIntent[]) => {
    try {
      return readIntents(localStorage).find((i) => !tried.some((t) => t.id === i.id && t.account === i.account));
    } catch {
      return undefined;
    }
  };
  if (!next([])) return Promise.resolve();
  running = (async () => {
    try {
      const tried: EraseIntent[] = [];
      for (let i = next(tried); i; i = next(tried)) {
        tried.push(i);
        if (await finishIntent(i)) dropIntent(localStorage, i);
      }
    } catch (err) {
      console.warn('Чергу видалення не пройдено:', err);
    } finally {
      running = null;
    }
  })();
  return running;
}

/**
 * Видалити акаунт: воркер → база → пристрій. Саме так, бо після бази токена вже не буде, і воркер
 * нас не впустить. false — стерто не все, акаунт лишився або відповіді немає.
 */
export async function eraseAccountEverywhere(): Promise<boolean> {
  let account: string | undefined;
  try {
    account = (await within(supabase.auth.getSession())).data.session?.user?.id;
  } catch { /* немає звʼязку */ }
  if (!account) return false;
  deleting.add(account);
  try {
    // намір — до воркера: його «так» може загубитись дорогою, а блок на акаунті вже стоятиме
    const intent = { id: '', account, started: true };
    addIntent(localStorage, intent);
    const undo = async () => {
      if (await fromWorker('/account/restore', account, {})) dropIntent(localStorage, intent);
    };
    if (!(await fromWorker('/account/delete', account, {}))) {
      await undo();
      return false;
    }
    const { error } = await within(supabase.rpc('delete_user_account'));
    if (error) {
      // код є — база відповіла «ні». Без коду відповіді не було: намір лишаємо, settleAccount зʼясує
      // воркер уже стер і заблокував акаунт: знімаємо блок. Не вийшло — намір лишається, знімемо згодом
      if (error.code) await undo();
      return false;
    }
    await leaveAccount(account);
    return true;
  } catch {
    return false;
  } finally {
    deleting.delete(account);
  }
}
