/**
 * Перелік ключів сховища пристрою: що з них про дитину, а що ні. За ним стирається дитина
 * (erase-child-core.ts) і за ним же тест storage-keys.test.ts шукає забуті ключі.
 * Новий ключ — дописати сюди, інакше тест упаде.
 */

/** Блоки стану дитини, які возить сімейна синхронізація: ключ = префікс + id профілю. */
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

/** Розмальовки: після id дитини ще крапка й назва картинки. */
export const COLORING_PREFIX = 'shk.coloring.v1.';

/** Усе, що лежить окремим ключем на дитину: префікс + id. */
export const CHILD_PREFIXES: string[] = [
  ...Object.values(BLOCKS),
  COLORING_PREFIX,
  // лише на цьому пристрої, між пристроями не їздять
  'shk.sparks.v1.',
  'shk.quit.v1.',
  'shk.lang.',
];

export type SharedKind = 'profiles' | 'active' | 'progress' | 'queue' | 'byChild' | 'codes' | 'device' | 'analytics';

/** Спільні ключі, де серед інших записів є й записи про дитину. */
export const SHARED_KEYS: [RegExp, SharedKind][] = [
  [/^(shk_guest|shk_user_.+)_profiles$/, 'profiles'],
  [/^(shk_guest|shk_user_.+)_active_profile_id$/, 'active'],
  [/^(shk_guest|shk_user_.+)_progress$/, 'progress'],
  [/^shk_sync_queue_.+$/, 'queue'],
  [/^shk\.sync\.(meta|at)\.v1(:.+)?$/, 'byChild'],
  [/^shk\.codes\.v1$/, 'codes'],
  [/^shk\.deviceChild$/, 'device'],
  [/^shk\.analytics\.queue\.v1$/, 'analytics'],
];

/** Не дані дитини: пристрій, роль дорослого, стан входу; `shk-pet-choice` — назва події, а не ключ. */
export const NOT_CHILD_KEYS: string[] = [
  // кого ще треба стерти в базі й воркері: лише id дитини й акаунт. Стирання дитини його не чіпає навмисно,
  // він зникає сам, коли сервери підтвердили (erase-queue.ts)
  'shk.erase.queue.v1',
  'shk_install_id',
  'shk_role',
  'shk.role',
  'shk.oauth.pending',
  'shk.confirm.tracked',
  'shk.sync.status.v1',
  'shk-pet-choice',
];

/** Так ігри пишуть, коли дитину ще не обрано: це нічиї дані. */
export const NO_CHILD_IDS: string[] = ['guest', 'none'];
