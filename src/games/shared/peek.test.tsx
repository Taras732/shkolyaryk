import { describe, expect, it, vi } from 'vitest';

vi.mock('@/pets/pets', () => ({ usePet: () => ({ img: '/pet.webp' }) }));
import { renderToStaticMarkup } from 'react-dom/server';
import { TaskBubble } from './preschool';

describe('TaskBubble: тварина в кутку', () => {
  it('лежить під вмістом сцени й не ловить дотики', () => {
    const html = renderToStaticMarkup(<TaskBubble text="Тест"><p>довгий текст</p></TaskBubble>);
    expect(html).toContain('isolation:isolate');
    expect(html).toMatch(/z-index:-1;pointer-events:none/);
  });
});
