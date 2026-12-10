import { UserSession } from './types';

export const CACHED_USER_KEY = 'aura_cached_user';

/**
 * Caches a lightweight copy of the signed-in user in sessionStorage for instant UI hydration.
 * Strips base64 `data:` image URLs (like uploaded photos) so sessionStorage never hits its 5MB quota
 * and breaks Navbar/Logout rendering. Full uploaded avatars are hydrated in-memory from `/api/auth/me`.
 */
export function writeCachedUser(user: UserSession | null | Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  try {
    if (!user) {
      sessionStorage.removeItem(CACHED_USER_KEY);
      return;
    }
    const rawAvatar = typeof user.avatar === 'string' ? user.avatar : undefined;
    const safeAvatar = rawAvatar && !rawAvatar.startsWith('data:') ? rawAvatar : undefined;
    const lightweight = { ...user, avatar: safeAvatar };
    sessionStorage.setItem(CACHED_USER_KEY, JSON.stringify(lightweight));
  } catch {
    try {
      sessionStorage.removeItem(CACHED_USER_KEY);
    } catch {
      // Ignore storage quota / privacy mode errors cleanly
    }
  }
}

export function readCachedUser(): UserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(CACHED_USER_KEY);
    return raw ? (JSON.parse(raw) as UserSession) : null;
  } catch {
    return null;
  }
}
