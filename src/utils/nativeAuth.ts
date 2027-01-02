import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase } from '@/utils/supabase';

const REDIRECT = 'studio.kuznya.shkolyaryk://auth';

export const isNativeApp = () => Capacitor.isNativePlatform();

// Google не пускає вхід із вбудованого WebView: відкриваємо системний браузер
// і повертаємось у застосунок за власною схемою.
export async function signInWithGoogleNative(): Promise<string | null> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: REDIRECT, skipBrowserRedirect: true },
  });
  if (error) return error.message;
  await Browser.open({ url: data.url });
  return null;
}

if (isNativeApp()) {
  App.addListener('appUrlOpen', async ({ url }) => {
    if (!url.startsWith(REDIRECT)) return;
    const code = new URL(url).searchParams.get('code');
    if (!code) return;
    await Browser.close().catch(() => {});
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) window.location.assign('/onboarding');
  });
}
