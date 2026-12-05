import { describe, it, expect } from 'vitest';
import { consentMetadata, hasPrivacyConsent, photoAiAllowed } from './consent-core';

describe('згоди', () => {
  it('без політики метадані не створюються', () => {
    expect(() => consentMetadata(false, true)).toThrow();
  });
  it('політика без фото: помічник вимкнений', () => {
    const user = { user_metadata: consentMetadata(true, false) };
    expect(hasPrivacyConsent(user)).toBe(true);
    expect(photoAiAllowed(user)).toBe(false);
  });
  it('обидві згоди: помічник дозволений', () => {
    const user = { user_metadata: consentMetadata(true, true) };
    expect(photoAiAllowed(user)).toBe(true);
  });
  it('акаунт без метаданих або без входу: нічого не дозволено', () => {
    expect(hasPrivacyConsent({ user_metadata: {} })).toBe(false);
    expect(hasPrivacyConsent(null)).toBe(false);
    expect(photoAiAllowed({ user_metadata: { consent_photo_ai: true } })).toBe(false);
  });
});
