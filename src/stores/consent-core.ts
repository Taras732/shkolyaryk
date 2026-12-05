/**
 * Згоди батьків. Лежать у user_metadata акаунта (їх записує signUp або updateUser),
 * тож є і в токені: воркер ІІ-помічника може перевірити їх без запиту в базу.
 */
export const CONSENT_VERSION = 1;

export type ConsentMeta = {
  consent_privacy_at?: string;
  consent_privacy_v?: number;
  consent_photo_ai?: boolean;
};

interface UserLike {
  user_metadata?: Record<string, unknown> | null;
}

export function consentMetadata(privacy: boolean, photoAi: boolean, now = new Date()): ConsentMeta {
  if (!privacy) throw new Error('Без згоди з політикою приватності акаунт не створюється');
  return {
    consent_privacy_at: now.toISOString(),
    consent_privacy_v: CONSENT_VERSION,
    consent_photo_ai: photoAi,
  };
}

/** Згоду з політикою дано. Акаунти без неї (наприклад, щойно з Google) проходять екран згоди. */
export function hasPrivacyConsent(user: UserLike | null | undefined): boolean {
  const m = user?.user_metadata;
  return !!m && typeof m.consent_privacy_at === 'string' && m.consent_privacy_at.length > 0;
}

/** Окрема згода на надсилання фото завдань ІІ-помічнику. Без неї помічник вимкнений для родини. */
export function photoAiAllowed(user: UserLike | null | undefined): boolean {
  return hasPrivacyConsent(user) && user?.user_metadata?.consent_photo_ai === true;
}
