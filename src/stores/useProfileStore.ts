import { create } from 'zustand';
import { supabase } from '@/utils/supabase';
import { storage } from '@/utils/storage';
import { childOnDevice } from '@/utils/child-storage';
import { addIntent, eraseChild, readIntents } from '@/school/erase-child-core';
import { finishErasing, finishIntent, isAccountErased } from '@/school/erase-queue';
import type { ClassLevel } from '@/games/types';

export interface ChildProfile {
  id: string;
  parent_id?: string;
  nickname: string;
  age_group: 'under_4' | '5-6' | '6-7' | '7-8';
  /**
   * Навчальний клас дитини (G1). Джерело істини для рівня контенту й адаптивності.
   * Опційне: заповнюється онбордингом вибору класу (G5) / діагностикою (G4);
   * поки не заданий — виводиться з age_group у profileClass() (лише до 2 класу).
   */
  class_level?: ClassLevel | null;
  avatar_id: string;
  total_stars: number;
  created_at: string;
}

export interface GameProgress {
  game_id: string;
  level: number;
  stars: number;
  history: Record<string, any>;
  updated_at: string;
}

/** 'done' — стерто скрізь; 'later' — з пристрою стерто, решту зітремо, коли відповість сервер; 'stuck' — пристрій не дав стерти все. */
export type DeleteOutcome = 'done' | 'later' | 'stuck';

interface ProfileState {
  profiles: ChildProfile[];
  activeProfile: ChildProfile | null;
  progress: Record<string, Record<string, GameProgress>>; // profileId -> game_id -> progress
  loading: boolean;
  syncing: boolean;
  error: string | null;
  
  // Actions
  loadProfiles: (parentUserId?: string) => Promise<void>;
  createProfile: (nickname: string, ageGroup: ChildProfile['age_group'], avatarId: string, parentUserId?: string, classLevel?: ClassLevel | null) => Promise<void>;
  deleteProfile: (profileId: string, parentUserId?: string) => Promise<DeleteOutcome>;
  selectProfile: (profileId: string) => void;
  /** Змінити клас дитини (рівень — за дитиною, не за віком). Під акаунтом — і в базі. */
  setProfileClass: (profileId: string, classLevel: ClassLevel, parentUserId?: string) => void;
  updateProgress: (profileId: string, gameId: string, level: number, starsEarned: number, history: any, parentUserId?: string) => Promise<void>;
  syncPendingData: (parentUserId: string) => Promise<void>;
}

// Local storage key helper
const getGuestProfilesKey = () => 'shk_guest_profiles';
const getGuestActiveProfileKey = () => 'shk_guest_active_profile_id';
const getGuestProgressKey = () => 'shk_guest_progress';

const getUserProfilesKey = (userId: string) => `shk_user_${userId}_profiles`;
const getUserActiveProfileKey = (userId: string) => `shk_user_${userId}_active_profile_id`;
const getUserProgressKey = (userId: string) => `shk_user_${userId}_progress`;
const getSyncQueueKey = (userId: string) => `shk_sync_queue_${userId}`;

/** Діти акаунта, відомі цьому пристрою. */
export const cachedProfileIds = (userId: string): string[] =>
  (storage.getJSON<ChildProfile[]>(getUserProfilesKey(userId)) ?? []).map((p) => p.id);

/** Без дітей, яких уже немає на пристрої: їх могли видалити в іншій вкладці, а тут вони ще в памʼяті. */
const stillHere = (profiles: ChildProfile[]): ChildProfile[] => profiles.filter((p) => childOnDevice(p.id));

/** Діти, яких уже вирішили стерти: у списки не повертаємо, хоч би що відповіла база. */
const beingErased = (): Set<string> => {
  try {
    return new Set(readIntents(localStorage).map((i) => i.id));
  } catch {
    return new Set();
  }
};

/** Відправки в базу, що йдуть просто зараз. */
const sending = new Set<Promise<void>>();
/**
 * Дочекатися відправок, які вже почались: серед них може бути створення дитини. Стерти її в базі раніше,
 * ніж вона туди дійшла, означало б отримати її назад.
 */
export const sendingDone = async (): Promise<void> => void (await Promise.allSettled([...sending]));

interface SyncQueueItem {
  id: string;
  type: 'create_profile' | 'update_progress';
  profileId: string;
  payload: any;
  timestamp: number;
}

/** Діти, створені на цьому пристрої, яких база ще не має. */
export const unsentProfileIds = (userId: string): string[] =>
  (storage.getJSON<SyncQueueItem[]>(getSyncQueueKey(userId)) ?? [])
    .filter((i) => i.type === 'create_profile').map((i) => i.profileId);

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  activeProfile: null,
  progress: {},
  loading: false,
  syncing: false,
  error: null,

  loadProfiles: async (parentUserId) => {
    set({ loading: true, error: null });
    // недостерте з минулого разу: з пристрою зникає одразу, база й воркер — у фоні
    void finishErasing();
    const goneAtStart = beingErased();

    if (!parentUserId) {
      // 1. Guest Mode: Load from localStorage
      const cachedProfiles = (storage.getJSON<ChildProfile[]>(getGuestProfilesKey()) || []).filter((p) => !goneAtStart.has(p.id));
      const cachedActiveId = storage.get(getGuestActiveProfileKey());
      const cachedProgress = storage.getJSON<Record<string, Record<string, GameProgress>>>(getGuestProgressKey()) || {};

      const activeProfile = cachedProfiles.find(p => p.id === cachedActiveId) || cachedProfiles[0] || null;

      set({
        profiles: cachedProfiles,
        activeProfile,
        progress: cachedProgress,
        loading: false
      });
    } else {
      // 2. Logged In Mode: Try syncing local queue first, then fetch from Supabase
      const localProfilesKey = getUserProfilesKey(parentUserId);
      const localActiveKey = getUserActiveProfileKey(parentUserId);
      const localProgressKey = getUserProgressKey(parentUserId);

      // Load cached local copy immediately for instant UI render
      const cachedProfiles = (storage.getJSON<ChildProfile[]>(localProfilesKey) || []).filter((p) => !goneAtStart.has(p.id));
      const cachedActiveId = storage.get(localActiveKey);
      const cachedProgress = storage.getJSON<Record<string, Record<string, GameProgress>>>(localProgressKey) || {};
      const activeProfile = cachedProfiles.find(p => p.id === cachedActiveId) || cachedProfiles[0] || null;

      set({
        profiles: cachedProfiles,
        activeProfile,
        progress: cachedProgress,
        loading: false
      });

      // Fetch fresh data from Supabase in the background
      try {
        // без чинного токена RLS віддає порожній список без помилки — ним не можна затирати дітей на пристрої
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('немає чинного входу');
        await get().syncPendingData(parentUserId);

        const { data: dbRows, error: pError } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: true });

        if (pError) throw pError;

        // Fetch progress for these profiles
        const profileIds = dbRows.map(p => p.id);
        let dbProgressMap: Record<string, Record<string, GameProgress>> = {};

        if (profileIds.length > 0) {
          const { data: dbProgress, error: prError } = await supabase
            .from('progress')
            .select('*')
            .in('profile_id', profileIds);

          if (prError) throw prError;

          dbProgress.forEach(row => {
            if (!dbProgressMap[row.profile_id]) {
              dbProgressMap[row.profile_id] = {};
            }
            dbProgressMap[row.profile_id][row.game_id] = {
              game_id: row.game_id,
              level: row.level,
              stars: row.stars,
              history: row.history,
              updated_at: row.updated_at
            };
          });
        }

        // Чого база ще не прийняла (або що зіграно, поки йшов запит), лишається з пристрою
        const local = storage.getJSON<Record<string, Record<string, GameProgress>>>(localProgressKey) || {};
        const localProfiles = storage.getJSON<ChildProfile[]>(localProfilesKey) || [];
        if (isAccountErased(parentUserId)) return;
        // Дитину стерли, поки йшов запит (тут чи в іншій вкладці): відповідь бази про неї вже застаріла
        const gone = new Set([...goneAtStart, ...beingErased()]);
        for (const p of cachedProfiles) if (!localProfiles.some((l) => l.id === p.id)) gone.add(p.id);
        const dbProfiles = dbRows.filter((p) => !gone.has(p.id));
        for (const id of gone) delete dbProgressMap[id];
        for (const item of storage.getJSON<SyncQueueItem[]>(getSyncQueueKey(parentUserId)) || []) {
          const kid = localProfiles.find((p) => p.id === item.profileId);
          if (item.type === 'create_profile') {
            if (kid && !dbProfiles.some((p) => p.id === kid.id)) dbProfiles.push(kid);
          } else {
            const mine = local[item.profileId]?.[item.payload.game_id];
            if (mine) (dbProgressMap[item.profileId] ??= {})[item.payload.game_id] = mine;
          }
        }

        // Cache fresh data locally
        storage.setJSON(localProfilesKey, dbProfiles);
        storage.setJSON(localProgressKey, dbProgressMap);

        const freshActiveProfile = dbProfiles.find(p => p.id === cachedActiveId) || dbProfiles[0] || null;
        if (freshActiveProfile) {
          storage.set(localActiveKey, freshActiveProfile.id);
        }

        set({
          profiles: dbProfiles,
          activeProfile: freshActiveProfile,
          progress: dbProgressMap
        });
      } catch (err: any) {
        console.warn('Sync failed, using local offline data:', err);
        set({ error: err.message });
      }
    }
  },

  setProfileClass: (profileId, classLevel, parentUserId) => {
    const profiles = stillHere(get().profiles).map((p) => (p.id === profileId ? { ...p, class_level: classLevel } : p));
    storage.setJSON(parentUserId ? getUserProfilesKey(parentUserId) : getGuestProfilesKey(), profiles);
    const active = get().activeProfile;
    set({ profiles, activeProfile: active && active.id === profileId ? { ...active, class_level: classLevel } : active });
    // інакше наступне завантаження з бази повернуло б старий клас
    if (parentUserId) void supabase.from('profiles').update({ class_level: classLevel }).eq('id', profileId).then(({ error }) => {
      if (error) console.warn('Клас не збережено в базі:', error.message);
    });
  },

  createProfile: async (nickname, ageGroup, avatarId, parentUserId, classLevel) => {
    const newProfile: ChildProfile = {
      id: crypto.randomUUID(),
      nickname,
      age_group: ageGroup,
      class_level: classLevel ?? null,
      avatar_id: avatarId,
      total_stars: 0,
      created_at: new Date().toISOString()
    };

    if (!parentUserId) {
      // Guest Mode: Write locally
      const updatedProfiles = [...stillHere(get().profiles), newProfile];
      storage.setJSON(getGuestProfilesKey(), updatedProfiles);
      set({ 
        profiles: updatedProfiles,
        activeProfile: get().activeProfile ? get().activeProfile : newProfile
      });
      if (!get().activeProfile) {
        storage.set(getGuestActiveProfileKey(), newProfile.id);
      }
    } else {
      // User Mode: Write locally & queue for sync
      const localProfilesKey = getUserProfilesKey(parentUserId);
      const queueKey = getSyncQueueKey(parentUserId);

      const updatedProfiles = [...stillHere(get().profiles), newProfile];
      storage.setJSON(localProfilesKey, updatedProfiles);

      // Черга — раніше за set(): вибір дитини одразу шле подію, а та має бачити, що профіль ще не в базі
      const queue = storage.getJSON<SyncQueueItem[]>(queueKey) || [];
      queue.push({
        id: crypto.randomUUID(),
        type: 'create_profile',
        profileId: newProfile.id,
        payload: { nickname, age_group: ageGroup, avatar_id: avatarId, class_level: classLevel ?? null },
        timestamp: Date.now()
      });
      storage.setJSON(queueKey, queue);

      set({ 
        profiles: updatedProfiles,
        activeProfile: get().activeProfile ? get().activeProfile : newProfile
      });
      if (!get().activeProfile) {
        storage.set(getUserActiveProfileKey(parentUserId), newProfile.id);
      }

      // Attempt background sync
      get().syncPendingData(parentUserId).catch(console.error);
    }
  },

  deleteProfile: async (profileId, parentUserId) => {
    // намір — найперше: якщо застосунок закриють на будь-якому кроці далі, стирання продовжиться з нього
    const intent = { id: profileId, account: parentUserId ?? '' };
    let saved = false;
    try {
      saved = addIntent(localStorage, intent);
    } catch { /* сховища немає зовсім: стираємо без черги */ }

    const profiles = stillHere(get().profiles).filter(p => p.id !== profileId);
    const activeProfile = profiles.find(p => p.id === get().activeProfile?.id) ?? profiles[0] ?? null;
    const progress = Object.fromEntries(Object.entries(get().progress).filter(([id]) => id !== profileId));

    // список без дитини — першим: поки його немає, запис з відкритої гри ще вважався б дозволеним
    storage.setJSON(parentUserId ? getUserProfilesKey(parentUserId) : getGuestProfilesKey(), profiles);
    try {
      if (!eraseChild(localStorage, profileId)) console.warn('Не всі дані дитини стерто з пристрою');
      // сховище було переповнене: після стирання місце є
      saved ||= addIntent(localStorage, intent);
    } catch (err) {
      console.warn('Сховище недоступне, дані дитини не стерто:', err);
    }
    const activeKey = parentUserId ? getUserActiveProfileKey(parentUserId) : getGuestActiveProfileKey();
    if (activeProfile) storage.set(activeKey, activeProfile.id);
    set({ profiles, activeProfile, progress });

    // наміру немає в черзі — повторити буде нікому, тож «решту зітремо потім» обіцяти не можна
    if (!saved) return (await finishIntent(intent)) ? 'done' : 'stuck';
    await finishErasing();
    if (!beingErased().has(profileId)) return 'done';
    try {
      if (!eraseChild(localStorage, profileId)) return 'stuck';
    } catch {
      return 'stuck';
    }
    return parentUserId ? 'later' : 'done';
  },

  selectProfile: (profileId) => {
    const profile = get().profiles.find(p => p.id === profileId) || null;
    if (profile) {
      const activeUser = supabase.auth.getUser(); // Sync key check
      activeUser.then(({ data: { user } }) => {
        if (user) {
          if (childOnDevice(profileId)) storage.set(getUserActiveProfileKey(user.id), profileId);
        } else if (childOnDevice(profileId)) {
          storage.set(getGuestActiveProfileKey(), profileId);
        }
      });
      set({ activeProfile: profile });
    }
  },

  updateProgress: async (profileId, gameId, level, starsEarned, history, parentUserId) => {
    // дитину видалили, поки гра була відкрита: результат нічий
    if (!childOnDevice(profileId)) return;
    const currentProgressMap = Object.fromEntries(Object.entries(get().progress).filter(([id]) => childOnDevice(id)));
    if (!currentProgressMap[profileId]) {
      currentProgressMap[profileId] = {};
    }

    const previousProgress = currentProgressMap[profileId][gameId];
    const newStars = Math.max(previousProgress?.stars || 0, starsEarned);
    const addedStars = Math.max(0, newStars - (previousProgress?.stars || 0));

    const newProgress: GameProgress = {
      game_id: gameId,
      level: Math.max(previousProgress?.level || 1, level),
      stars: newStars,
      history: { ...(previousProgress?.history || {}), ...history },
      updated_at: new Date().toISOString()
    };

    currentProgressMap[profileId][gameId] = newProgress;

    // Update profile stars too
    const updatedProfiles = stillHere(get().profiles).map(p => {
      if (p.id === profileId) {
        return { ...p, total_stars: p.total_stars + addedStars };
      }
      return p;
    });

    const activeProfile = get().activeProfile?.id === profileId 
      ? updatedProfiles.find(p => p.id === profileId) || null 
      : get().activeProfile;

    if (!parentUserId) {
      // Guest Mode: save locally
      storage.setJSON(getGuestProgressKey(), currentProgressMap);
      storage.setJSON(getGuestProfilesKey(), updatedProfiles);
      set({ progress: currentProgressMap, profiles: updatedProfiles, activeProfile });
    } else {
      // User Mode: save locally & queue
      const localProfilesKey = getUserProfilesKey(parentUserId);
      const localProgressKey = getUserProgressKey(parentUserId);
      const queueKey = getSyncQueueKey(parentUserId);

      storage.setJSON(localProfilesKey, updatedProfiles);
      storage.setJSON(localProgressKey, currentProgressMap);
      set({ progress: currentProgressMap, profiles: updatedProfiles, activeProfile });

      // Add progress update to queue
      const queue = storage.getJSON<SyncQueueItem[]>(queueKey) || [];
      queue.push({
        id: crypto.randomUUID(),
        type: 'update_progress',
        profileId,
        // саме захищений рівень: база перезаписує рядок, а легший рівень після складнішого нічого не закриває
        payload: { game_id: gameId, level: newProgress.level, stars: newStars, history },
        timestamp: Date.now()
      });
      storage.setJSON(queueKey, queue);

      // Attempt background sync
      get().syncPendingData(parentUserId).catch(console.error);
    }
  },

  syncPendingData: (parentUserId) => {
    const run = (async () => {
      const queueKey = getSyncQueueKey(parentUserId);
      const queue = storage.getJSON<SyncQueueItem[]>(queueKey) || [];
      if (queue.length === 0) return;

      set({ syncing: true });
      const done = new Set<string>();

      // Temporary map to translate local temporary profile IDs to DB created profile IDs
      const idMap: Record<string, string> = {};

      for (const item of queue) {
        // видалена, поки йшла відправка: черга тут — знімок, у ньому вона ще є
        if (!childOnDevice(item.profileId)) continue;
        try {
          const targetProfileId = idMap[item.profileId] || item.profileId;

          if (item.type === 'create_profile') {
            // 1. Уже в БД (напр. попередній запуск)? Перевіряємо за ЄДИНИМ id.
            const { data: existing } = await supabase
              .from('profiles')
              .select('id')
              .eq('id', targetProfileId)
              .limit(1);

            if (existing && existing.length > 0) {
              idMap[item.profileId] = targetProfileId;
              done.add(item.id);
              continue;
            }
            if (!childOnDevice(item.profileId)) continue;

            // Insert у Supabase з ТИМ САМИМ локальним id (валідний UUID), щоб id
            // профілю був ЄДИНИЙ у localStorage і БД. Інакше запити кабінету/плану/
            // mastery по локальному id бʼють по неіснуючому DB-рядку → порожньо.
            const { error } = await supabase
              .from('profiles')
              .insert({
                id: targetProfileId,
                parent_id: parentUserId,
                nickname: item.payload.nickname,
                age_group: item.payload.age_group,
                avatar_id: item.payload.avatar_id,
                class_level: item.payload.class_level ?? null
              });

            if (error) throw error;
            idMap[item.profileId] = targetProfileId;
          } else if (item.type === 'update_progress') {
            // Update progress
            const { error } = await supabase
              .from('progress')
              .upsert({
                profile_id: targetProfileId,
                game_id: item.payload.game_id,
                level: item.payload.level,
                stars: item.payload.stars,
                history: item.payload.history,
                updated_at: new Date().toISOString()
              }, { onConflict: 'profile_id,game_id' });

            if (error) throw error;

            // Загальні зірки дитини = сума найкращих зірок за всіма іграми (так само рахує updateProgress)
            const { data: rows } = await supabase
              .from('progress')
              .select('stars')
              .eq('profile_id', targetProfileId);

            if (rows && rows.length > 0) {
              await supabase
                .from('profiles')
                .update({ total_stars: rows.reduce((sum, r) => sum + (r.stars ?? 0), 0) })
                .eq('id', targetProfileId);
            }
          }
          done.add(item.id);
        } catch (err) {
          console.error('Error syncing item:', item, err);
        }
      }

      // Прибираємо лише відправлене: поки йшов запит, у чергу могла стати нова гра
      if (!isAccountErased(parentUserId)) {
        storage.setJSON(queueKey, (storage.getJSON<SyncQueueItem[]>(queueKey) || []).filter((i) => !done.has(i.id)));
      }
      set({ syncing: false });
    })();
    sending.add(run);
    return run.finally(() => sending.delete(run));
  }
}));
