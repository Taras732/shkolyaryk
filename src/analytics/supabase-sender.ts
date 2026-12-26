import { supabase } from '@/utils/supabase';
import { RejectedError, type EventRow, type EventSender } from './events';

/** Пише пакет у analytics_events. upsert за id з ignoreDuplicates: повторна відправка не дублює. */
export const supabaseSender: EventSender = {
  async send(rows: EventRow[]) {
    const { error } = await supabase
      .from('analytics_events')
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (!error) return;
    // 22xxx — невірні дані, 23xxx — порушене обмеження: такий рядок не пройде й при повторі
    if (/^2[23]/.test(error.code ?? '')) throw new RejectedError(error.message);
    throw new Error(error.message);
  },
};
