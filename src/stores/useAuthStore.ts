import { create } from 'zustand';
import { supabase } from '@/utils/supabase';
import { isNativeApp, signInWithGoogleNative } from '@/utils/nativeAuth';
import { User, Session } from '@supabase/supabase-js';
import { track } from '@/analytics';
import { describeAuthError } from './auth-errors-core';
import { consentMetadata } from './consent-core';
import { eraseAccountEverywhere } from '@/school/erase-queue';

const OAUTH_FLAG = 'shk.oauth.pending';
const CONFIRM_FLAG = 'shk.confirm.tracked';
const flag = (k: string, v?: string): string | null => {
  try {
    if (v === undefined) return sessionStorage.getItem(k);
    sessionStorage.setItem(k, v);
  } catch { /* без памʼяті — не біда */ }
  return null;
};

/** Вхід, що лежить на пристрої, навіть прострочений. null — на пристрої ніхто не увійшов. */
export function storedSession(): Session | null {
  try {
    const key = (supabase.auth as unknown as { storageKey: string }).storageKey;
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Session | null;
  } catch {
    return null;
  }
}

/**
 * Вхід, збережений на пристрої, коли його токен прострочений. Supabase в такому разі віддає
 * «сесії немає», доки не достукається до сервера: без інтернету дитина бачила б екран входу.
 */
function expiredStoredUser(): User | null {
  const s = storedSession();
  // 90 с — запас, з яким supabase-js вважає токен простроченим
  return s?.refresh_token && s.user?.id && (s.expires_at ?? 0) * 1000 - Date.now() < 90_000 ? s.user : null;
}

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  error: string | null;
  /** Пошта, на яку надіслано лист підтвердження: показуємо екран «перевірте пошту». */
  pendingEmail: string | null;
  signUp: (email: string, password: string, consent: { photoAi: boolean }) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  updatePassword: (password: string) => Promise<boolean>;
  saveConsent: (photoAi: boolean) => Promise<boolean>;
  clearPending: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  /** true — стерто скрізь. false — акаунт лишився або відповіді немає, у `error` є текст для батьків. */
  deleteAccount: () => Promise<boolean>;
  clearError: () => void;
  initialize: () => () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  loading: true,
  error: null,
  pendingEmail: null,

  signUp: async (email, password, consent) => {
    set({ loading: true, error: null, pendingEmail: null });
    track('sign_up_start', { method: 'email' });
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: consentMetadata(true, consent.photoAi),
        emailRedirectTo: window.location.origin + '/?confirmed=1',
      },
    });
    // Supabase не видає помилку, якщо пошта вже зайнята: у user порожній identities
    const taken = !error && !!data.user && (data.user.identities?.length ?? 1) === 0;
    if (error || taken) {
      const p = describeAuthError(taken ? 'User already registered' : error?.message);
      track('sign_up_done', { method: 'email', ok: false, reason: p.reason });
      set({ error: p.text, loading: false });
      return;
    }
    track('sign_up_done', { method: 'email', ok: true });
    // без сесії — ще треба підтвердити пошту
    set({ loading: false, pendingEmail: data.session ? null : email });
  },

  signIn: async (email, password) => {
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const p = describeAuthError(error.message);
      track('sign_in', { method: 'email', ok: false, reason: p.reason });
      set({ error: p.text, loading: false });
    } else {
      track('sign_in', { method: 'email', ok: true });
      set({ loading: false });
    }
  },

  requestPasswordReset: async (email) => {
    set({ loading: true, error: null });
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password',
    });
    if (error) {
      const p = describeAuthError(error.message);
      track('password_reset', { stage: 'request', ok: false, reason: p.reason });
      set({ error: p.text, loading: false });
      return false;
    }
    track('password_reset', { stage: 'request', ok: true });
    set({ loading: false });
    return true;
  },

  updatePassword: async (password) => {
    set({ loading: true, error: null });
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      const p = describeAuthError(error.message);
      track('password_reset', { stage: 'done', ok: false, reason: p.reason });
      set({ error: p.text, loading: false });
      return false;
    }
    track('password_reset', { stage: 'done', ok: true });
    set({ loading: false });
    return true;
  },

  /** Згода для акаунтів, що прийшли без форми з галочками (Google). */
  saveConsent: async (photoAi) => {
    set({ loading: true, error: null });
    const { data, error } = await supabase.auth.updateUser({ data: consentMetadata(true, photoAi) });
    if (error) {
      set({ error: describeAuthError(error.message).text, loading: false });
      return false;
    }
    // воркер читає згоду з токена: без нового токена він ще годину бачив би стару
    const { data: fresh } = await supabase.auth.refreshSession();
    set({ user: fresh.user ?? data.user ?? null, session: fresh.session ?? useAuthStore.getState().session, loading: false });
    return true;
  },

  clearPending: () => set({ pendingEmail: null, error: null }),

  signInWithGoogle: async () => {
    set({ loading: true, error: null });
    if (isNativeApp()) {
      const error = await signInWithGoogleNative();
      set({ error, loading: false });
      return;
    }
    // Redirect на ПОТОЧНИЙ origin — щоб вхід працював на будь-якому домені
    // (localhost, dev, prod), а не лише на одному захардкодженому.
    // ⚠️ Кожен домен має бути доданий у Supabase → Auth → URL Configuration →
    // Redirect URLs, інакше OAuth поверне 404 після входу.
    const redirectTo = window.location.origin + '/onboarding';
    // Google: невідомо, новий це акаунт чи старий, тож лише sign_in (після повернення)
    flag(OAUTH_FLAG, '1');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo
      }
    });
    if (error) {
      flag(OAUTH_FLAG, '');
      const p = describeAuthError(error.message);
      track('sign_in', { method: 'google', ok: false, reason: p.reason });
      set({ error: p.text, loading: false });
    }
  },

  signOut: async () => {
    set({ loading: true, error: null });
    const { error } = await supabase.auth.signOut();
    if (error) {
      track('sign_out', { ok: false, reason: describeAuthError(error.message).reason });
      set({ error: describeAuthError(error.message).text, loading: false });
    } else {
      track('sign_out', { ok: true });
      set({ user: null, session: null, loading: false });
    }
  },

  deleteAccount: async () => {
    set({ loading: true, error: null });
    const ok = await eraseAccountEverywhere();
    set({ loading: false, error: ok ? null : 'Не вдалося видалити все. Перевірте інтернет і спробуйте ще раз' });
    return ok;
  },

  clearError: () => set({ error: null }),

  initialize: () => {
    // 0. Токен прострочений: пускаємо дитину одразу, поки він оновлюється. Сесії ще немає, тож
    //    до воркера нічого не йде. Якщо вхід справді скасовано, supabase-js сам стирає його з памʼяті.
    const known = expiredStoredUser();
    if (known) set({ user: known, loading: false });
    // 1. Підписка на зміни: оновлюємо user/session, але НЕ чіпаємо loading тут —
    //    onAuthStateChange одразу віддає початкову подію (INITIAL_SESSION=null).
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      set({ session, user: session?.user ?? expiredStoredUser() });
      if (event === 'SIGNED_IN' && session) {
        // повернення з Google
        if (flag(OAUTH_FLAG)) {
          flag(OAUTH_FLAG, '');
          track('sign_in', { method: 'google', ok: true });
        }
        // перехід за посиланням з листа підтвердження
        const fromMail = /type=signup/.test(window.location.hash) || /[?&]confirmed=1/.test(window.location.search);
        if (fromMail && !flag(CONFIRM_FLAG)) {
          flag(CONFIRM_FLAG, '1');
          track('email_confirmed', {});
        }
      }
    });

    // 2. Розвʼязати початковий стан із наявної сесії. БЕЗ авто-входу: гостей більше
    //    не створюємо, вхід — лише з акаунтом.
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      set({ session, user: session?.user ?? expiredStoredUser(), loading: false });
    })();

    return () => {
      subscription.unsubscribe();
    };
  }
}));
