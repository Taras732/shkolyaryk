import { z } from 'zod';
import { addDeleted, keepDeleted, listKeys, markGone, recentlyGone, removeKeys, unmarkGone } from './erased';
import { eraseFromReports, isReportAccount, kyivNow, reportKeys, type ReportEnv } from './report';
import { eraseFromDocs, syncKeys, type SyncEnv } from './sync';

/** Стерти дитину чи весь акаунт з воркера. Повторний виклик безпечний: робить те саме ще раз. */

export type EraseEnv = SyncEnv & ReportEnv;

export const ChildBody = z.object({ id: z.string().min(1).max(64) });

async function wipeChild(env: EraseEnv, account: string, child: string): Promise<void> {
  // спершу позначка, тоді стирання: пізній запис між ними вже не пройде
  const deleted = await addDeleted(env, account, child);
  await eraseFromDocs(env, account, deleted);
  await eraseFromReports(env, account, child);
}

/** `final` — нічне прибирання: список видалених дітей дістає строк. Одразу не стираємо: якщо акаунт насправді живий, діти не повернуться. */
async function wipeAccount(env: EraseEnv, account: string, final = false): Promise<void> {
  await removeKeys(env, [
    ...syncKeys(env, account),
    ...reportKeys(env, account),
    // лічильник фото стираємо лише вночі (він і сам зникає за 2 доби): інакше «видалити й відновити» знімало б добову межу
    ...(final ? (await listKeys(env, `limit:${account}:`)) : []),
    ...(await listKeys(env, `gone:${account}:`)),
    ...(await listKeys(env, `day:${account}:`)),
  ]);
  if (final) await keepDeleted(env, account, true);
}

export async function deleteChild(env: EraseEnv, account: string, child: string): Promise<void> {
  // позначку ставимо й тоді, коли акаунт заблоковано: якщо він лишиться живий, дитина не повернеться
  await markGone(env, account, child);
  await wipeChild(env, account, child);
}

export async function deleteAccount(env: EraseEnv, account: string): Promise<void> {
  await markGone(env, account);
  await wipeAccount(env, account);
}

/** База відмовилась видаляти акаунт: він живий, тож знову приймаємо його дані. Стерте пристрої надішлють самі. */
export async function restoreAccount(env: EraseEnv, account: string): Promise<void> {
  await keepDeleted(env, account, false);
  await unmarkGone(env, account);
}

const SWEEP_HOUR = 4;

/**
 * Раз на добу, вночі, стерти ще раз тих, кого видалили за останні 2 доби. Запит, що почався до видалення,
 * міг дописати своє після нього, а KV до хвилини віддає старе в інших місцях. Тут токен уже недійсний.
 */
export async function sweep(env: EraseEnv, now: Date): Promise<void> {
  if (kyivNow(now).hour !== SWEEP_HOUR) return;
  for (const { account, child } of await recentlyGone(env)) {
    try {
      if (child === undefined) await wipeAccount(env, account, true);
      else await wipeChild(env, account, child);
    } catch {
      // одна невдача не зупиняє решту: позначка лишається, завтра спробуємо знову
    }
  }
}
