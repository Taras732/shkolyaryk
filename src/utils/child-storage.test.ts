import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eraseChild } from '@/school/erase-child-core';
import { memoryStorage } from '@/school/test-storage';
import { saveSparks } from '@/pets/sparks';
import { emptyGarden, saveGarden } from '@/pets/garden';
import { savePysanka } from '@/pets/pysanka';
import { markEaten } from '@/pets/food';
import { addToWardrobe } from '@/pets/wardrobe';
import { choosePet } from '@/pets/state';
import { addSticker } from '@/pets/album';
import { saveDict } from '@/games/english-words/storage';
import { saveStats } from '@/games/times-tables/storage';
import { savePlan } from '@/school/family-plan';
import { saveRewards } from '@/school/rewards';
import { todaySmartPlan } from '@/school/smart-plan';
import { logGame } from '@/school/game-log';
import { createDailyPlan, upsertMasteryMany } from '@/school/db';
import { issueCode, setDeviceChild } from '@/school/device-code';
import { applyDoc } from '@/school/family-sync';
import { recordActivity } from './activity';

/** Гра чи екран відкриті, а дитину вже видалили (в іншій вкладці): назад вона не записується. */
const mem = new Map<string, string>();
const any = {} as never;

const WRITERS: Record<string, (id: string) => unknown> = {
  іскри: (id) => saveSparks(id, any),
  город: (id) => saveGarden(id, emptyGarden()),
  писанки: (id) => savePysanka(id, any),
  їжа: (id) => markEaten(id),
  гардероб: (id) => addToWardrobe(id, 'hat'),
  друг: (id) => choosePet(id, 'cat'),
  наліпки: (id) => addSticker(id, 'symbols', 'x'),
  словник: (id) => saveDict(id, any),
  таблиця: (id) => saveStats(id, {}),
  план: (id) => savePlan(id, any),
  нагороди: (id) => saveRewards(id, any),
  'розумний план': (id) => todaySmartPlan(id, () => [], 0),
  журнал: (id) => logGame(id, any),
  активність: (id) => recordActivity(id),
  'план дня': (id) => createDailyPlan(id, '2027-01-01', []),
  'тест на рівень': (id) => upsertMasteryMany([{ profile_id: id, skill_id: 's', mastery: 1 }]),
  'дитина пристрою': (id) => setDeviceChild(id),
  'код пристрою': (id) => issueCode(id),
  синхронізація: (id) => applyDoc({ profiles: [], states: { [id]: { log: { data: '[]', at: 1 } } } }, false, 'acc'),
};

beforeEach(() => {
  mem.clear();
  vi.stubGlobal('localStorage', memoryStorage(mem));
  vi.stubGlobal('window', { dispatchEvent: () => true });
  mem.set('shk_user_acc_profiles', JSON.stringify([{ id: 'kid' }, { id: 'sis' }]));
});
const about = (id: string) => [...mem].filter(([k, v]) => k.endsWith(id) || v.includes(`"${id}"`) || v === id);

describe('запис для видаленої дитини ігнорується', () => {
  it.each(Object.entries(WRITERS))('%s', async (_, write) => {
    eraseChild(memoryStorage(mem), 'kid');
    await write('kid');
    expect(about('kid')).toEqual([]);
    // а для сестри запис працює: перевірка не порожня
    const before = JSON.stringify([...mem]);
    await write('sis');
    expect(JSON.stringify([...mem])).not.toBe(before);
  });
});
