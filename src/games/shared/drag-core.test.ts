import { describe, expect, it } from 'vitest';
import { dropAt, dropValue, isDrag, isOrphaned } from './drag-core';

describe('drag-core', () => {
  it('дотик без руху — не перетягування', () => {
    expect(isDrag({ x: 10, y: 10 }, { x: 13, y: 12 })).toBe(false);
    expect(isDrag({ x: 10, y: 10 }, { x: 40, y: 10 })).toBe(true);
  });
  it('місце скидання знаходиться через найближчого предка', () => {
    const zone = { getAttribute: () => '1' };
    const inner = { closest: () => zone } as unknown as Element;
    const outer = { closest: () => null } as unknown as Element;
    expect(dropValue(inner)).toBe('1');
    expect(dropValue(outer)).toBeNull();
    expect(dropAt([outer, inner])).toBe('1');
    expect(dropAt([outer])).toBeNull();
  });
  it('рух, чий предмет зник з екрана, вважається покинутим і не блокує нові', () => {
    expect(isOrphaned(null)).toBe(false);
    expect(isOrphaned({ el: { isConnected: true } })).toBe(false);
    expect(isOrphaned({ el: { isConnected: false } })).toBe(true);
  });
});
