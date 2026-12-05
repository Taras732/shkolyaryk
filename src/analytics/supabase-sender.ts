import { supabase } from '@/utils/supabase';
import type { EventRow, EventSender } from './events';

/** Пише пакет у analytics_events. upsert за id з ignoreDuplicates: повторна відправка не дублює. */
export const supabaseSender: EventSender = {
  async send(rows: EventRow[]) {
    const { error } = await supabase
      .from('analytics_events')
      .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  },
};
