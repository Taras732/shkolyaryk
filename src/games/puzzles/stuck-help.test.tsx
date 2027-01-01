import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { STUCK_MS, StuckHelp, StuckHelpView, tooManyMoves } from './shared';

const act = () => {};
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

describe('«Не виходить?»: коли зʼявляється', () => {
  it('через 45 секунд', () => expect(STUCK_MS).toBe(45_000));
  it('коли ходів удвічі більше, ніж треба', () => {
    expect(tooManyMoves(7, 4)).toBe(false);
    expect(tooManyMoves(8, 4)).toBe(true);
    expect(tooManyMoves(9, 4)).toBe(true);
  });
  it('скільки треба — невідомо: ходи не рахуються', () => {
    expect(tooManyMoves(1000)).toBe(false);
    expect(tooManyMoves(0, 0)).toBe(false);
  });
});

describe('«Не виходить?»: що показує', () => {
  it('до часу місце зайняте, але кнопки не видно', () => {
    const html = renderToStaticMarkup(<StuckHelpView shown={false} open={false} />);
    expect(html).toContain('visibility:hidden');
    expect(buttons(html)).toEqual(['Не виходить?']);
  });
  it('закрита: одна кнопка', () => {
    const html = renderToStaticMarkup(<StuckHelpView shown open={false} onHint={act} onEasier={act} onOther={act} />);
    expect(html).toContain('visibility:visible');
    expect(buttons(html)).toEqual(['Не виходить?']);
  });
  it('відкрита: три дії', () => {
    expect(buttons(renderToStaticMarkup(<StuckHelpView shown open onHint={act} onEasier={act} onOther={act} />)))
      .toEqual(['💡 Підказка', '🌱 Простіше', '🎲 Інша гра']);
  });
  it('гра не дала підказки — кнопки «Підказка» немає', () => {
    expect(buttons(renderToStaticMarkup(<StuckHelpView shown open onEasier={act} onOther={act} />)))
      .toEqual(['🌱 Простіше', '🎲 Інша гра']);
  });
  it('перший рівень — кнопки «Простіше» немає', () => {
    expect(buttons(renderToStaticMarkup(<StuckHelpView shown open onHint={act} onOther={act} />)))
      .toEqual(['💡 Підказка', '🎲 Інша гра']);
  });
  it('щойно відкриті кнопки ще не натискаються (подвійний дотик)', () => {
    const html = renderToStaticMarkup(<StuckHelpView shown open ready={false} onHint={act} onEasier={act} onOther={act} />);
    expect(html.match(/disabled=""/g)).toHaveLength(3);
  });
  it('поза оболонкою гри не малює нічого', () => {
    expect(renderToStaticMarkup(<StuckHelp done={false} />)).toBe('');
  });
});
