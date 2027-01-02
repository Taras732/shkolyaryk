import { supabase } from '@/utils/supabase';
import { readLog } from './game-log';
import { eventsToFacts, logToFacts, type CabinetEvent, type PlayFact } from './parent-cabinet-core';

/** Звідки кабінет бере події дитини. У тестах — заглушка. */
export interface CabinetEventSource {
  fetchChildEvents(childId: string, sinceMs: number): Promise<CabinetEvent[]>;
}

const NAMES = ['game_start', 'task_answer', 'hint_used', 'game_finish', 'game_abandon'];

export const supabaseEventSource: CabinetEventSource = {
  async fetchChildEvents(childId, sinceMs) {
    const { data, error } = await supabase
      .from('analytics_events')
      .select('event_name, metadata, created_at')
      .eq('child_profile_id', childId)
      .in('event_name', NAMES)
      .gte('created_at', new Date(sinceMs).toISOString())
      .order('created_at', { ascending: false }) // за лімітом губимо найстаріші, а не сьогоднішні
      .limit(5000);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({
      name: String(r.event_name),
      at: Date.parse(String(r.created_at)),
      props: (r.metadata ?? {}) as Record<string, unknown>,
    }));
  },
};

const TIMEOUT_MS = 4000;
const WEEK_MS = 7 * 24 * 3600_000;

/** Підходи за тиждень: з подій; немає подій або вони не дійшли — з локального журналу. */
export async function loadFacts(
  source: CabinetEventSource,
  childId: string,
  now: number,
  readLocalLog: (id: string) => ReturnType<typeof readLog> = readLog,
): Promise<{ facts: PlayFact[]; from: 'events' | 'log' }> {
  try {
    const facts = eventsToFacts(
      await Promise.race([
        source.fetchChildEvents(childId, now - WEEK_MS - 24 * 3600_000),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), TIMEOUT_MS)),
      ]),
    );
    if (facts.length > 0) return { facts, from: 'events' };
  } catch {
    // немає мережі чи входу — беремо журнал
  }
  return { facts: logToFacts(readLocalLog(childId)), from: 'log' };
}
