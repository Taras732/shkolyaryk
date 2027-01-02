import { EN_AUDIO_FILES } from './en-audio-manifest';

/**
 * Озвучка англійською: спершу готовий запис `/audio/en/<slug>.mp3` (WebView на Android
 * не має speechSynthesis), інакше — голос браузера, якщо він є.
 */
const hasTts = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function canSpeak(): boolean {
  return hasTts() || (typeof window !== 'undefined' && typeof window.Audio === 'function');
}

export const enSlug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function englishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === 'en-GB') ?? voices.find((v) => v.lang === 'en-US') ?? voices.find((v) => v.lang.startsWith('en'));
}

let current: HTMLAudioElement | null = null;

export function speak(text: string): void {
  current?.pause();
  const slug = enSlug(text);
  if (EN_AUDIO_FILES.has(slug)) {
    current = new Audio(`/audio/en/${slug}.mp3`);
    void current.play()?.catch(() => {});
    return;
  }
  if (!hasTts()) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB';
  u.rate = 0.8; // повільніше — дитина чує кожен звук
  const v = englishVoice();
  if (v) u.voice = v;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
