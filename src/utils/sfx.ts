/** Короткі звуки гри без файлів (WebAudio): правильно, ще раз, перемога. */
type Kind = 'correct' | 'wrong' | 'win';

const NOTES: Record<Kind, number[]> = {
  correct: [660, 990],
  wrong: [330, 262],
  win: [523, 659, 784, 1047],
};

let ctx: AudioContext | null = null;

export function sfx(kind: Kind): void {
  if (typeof window === 'undefined' || !window.AudioContext) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const at = ctx.currentTime;
    NOTES[kind].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      const t = at + i * 0.11;
      osc.type = kind === 'wrong' ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(kind === 'wrong' ? 0.12 : 0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  } catch {
    /* без звуку гра працює так само */
  }
}
