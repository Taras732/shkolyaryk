import { supabase } from '@/utils/supabase';
import { RejectedError, type EventRow, type EventSender } from './events';

/**
 * Правило вставки (міграція 0007) не пускає подію про дитину, якої в акаунта вже немає.
 * Так само база відповідає, коли вхід втрачено, але тоді подія ще дійде після входу.
 * Тому відмова остаточна лише тоді, коли вхід чинний і події саме цього акаунта.
 */
async function refusedForChild(error: { code?: string; message: string }, rows: EventRow[]): Promise<boolean> {
  if (error.code !== '42501' || !/row-level security/i.test(error.message)) return false;
  const { data: { session } } = await supabase.auth.getSession();
  return !!session && rows.every((r) => r.user_id === session.user.id);
}

/** Пише пакет у analytics_events. upsert за id з ignoreDuplicates: повторна відправка не дублює. */
export const supabaseSender: EventSender = {
  async send(rows: EventRow[]) {
    const { error } = await supabase
      .from('analytics_events')
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (!error) return;
    // 22xxx — невірні дані, 23xxx — порушене обмеження: такий рядок не пройде й при повторі
    if (/^2[23]/.test(error.code ?? '')) throw new RejectedError(error.message);
    if (await refusedForChild(error, rows)) throw new RejectedError(error.message);
    throw new Error(error.message);
  },
};
