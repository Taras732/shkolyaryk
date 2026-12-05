import { describe, it, expect } from 'vitest';
import { describeAuthError, validEmail } from './auth-errors-core';

describe('помилки входу', () => {
  it.each([
    ['Invalid login credentials', 'bad_credentials'],
    ['Email not confirmed', 'not_confirmed'],
    ['User already registered', 'exists'],
    ['Password should be at least 6 characters.', 'weak_password'],
    ['Email rate limit exceeded', 'rate_limit'],
    ['TypeError: Failed to fetch', 'network'],
    ['New password should be different from the old password.', 'same_password'],
  ])('%s → %s', (msg, reason) => {
    const p = describeAuthError(msg);
    expect(p.reason).toBe(reason);
    expect(p.text).toMatch(/[а-яіїєґ]/i); // українською
  });
  it('невідоме — загальний текст без англійської', () => {
    const p = describeAuthError('boom');
    expect(p.reason).toBe('other');
    expect(p.text).not.toMatch(/boom/);
  });
  it('перевірка пошти', () => {
    expect(validEmail('a@b.ua')).toBe(true);
    expect(validEmail('a@b')).toBe(false);
    expect(validEmail('a b@c.ua')).toBe(false);
  });
});
