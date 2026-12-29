import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Pic } from './pic';

describe('Pic: картинка слова', () => {
  it('мак (🌺) малюється як мак, а не гібіскус', () => {
    const html = renderToStaticMarkup(<Pic e="🌺" size={46} />);
    expect(html).toContain('<svg');
    expect(html).toContain('aria-label="мак"');
    expect(html).not.toContain('🌺');
  });
  it('інші емодзі — як є', () => {
    expect(renderToStaticMarkup(<Pic e="🐱" size={46} />)).toContain('🐱');
  });
});
