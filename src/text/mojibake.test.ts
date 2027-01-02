import { describe, expect, it } from 'vitest';

// UTF-8 прочитаний як Latin-1: ʼ → Ê¼, ’ → â€™, à → Ã…
const MOJIBAKE = new RegExp('Ê¼|â€|Ã[\u0080-¿]');

const files = import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

describe('тексти без зіпсованих символів', () => {
  it('у src немає mojibake', () => {
    expect(Object.keys(files).length).toBeGreaterThan(50);
    const bad: string[] = [];
    for (const [file, src] of Object.entries(files)) {
      src.split('\n').forEach((line, i) => {
        if (MOJIBAKE.test(line)) bad.push(`${file}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
  it('немає повноширинних знаків (＋, ！): у шрифтах планшета їх може не бути, дитина бачить порожній прямокутник', () => {
    const bad = Object.entries(files).filter(([f, src]) => !f.endsWith('.test.ts') && /[\uFF01-\uFF60]/.test(src)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});
