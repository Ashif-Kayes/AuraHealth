export interface SavedLoginEmail {
  email: string;
  role?: string;
  lastUsedAt: number;
}

const SAVED_EMAILS_STORAGE_KEY = 'aura_saved_login_emails';
const MAX_SAVED_EMAILS = 10;

export function getSavedLoginEmails(): SavedLoginEmail[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_EMAILS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedLoginEmail =>
        Boolean(item) && typeof item.email === 'string' && item.email.trim().length > 0
    );
  } catch {
    return [];
  }
}

export function saveLoginEmail(email: string, role?: string): SavedLoginEmail[] {
  if (typeof window === 'undefined') return [];
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return getSavedLoginEmails();

  const existing = getSavedLoginEmails().filter(
    (item) => item.email.toLowerCase() !== cleanEmail
  );

  const next: SavedLoginEmail[] = [
    { email: cleanEmail, role, lastUsedAt: Date.now() },
    ...existing,
  ].slice(0, MAX_SAVED_EMAILS);

  try {
    localStorage.setItem(SAVED_EMAILS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }

  return next;
}

export function removeSavedLoginEmail(email: string): SavedLoginEmail[] {
  if (typeof window === 'undefined') return [];
  const target = email.trim().toLowerCase();
  const next = getSavedLoginEmails().filter((item) => item.email.toLowerCase() !== target);

  try {
    localStorage.setItem(SAVED_EMAILS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }

  return next;
}
