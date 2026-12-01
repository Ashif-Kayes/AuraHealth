import { ActiveFamilyProfile } from '@/lib/types';

export const ACTIVE_FAMILY_STORAGE_KEY = 'aura_active_family_member';
export const FAMILY_PROFILE_CHANGE_EVENT = 'aura_profile_change';

export const FAMILY_RELATIONSHIPS = [
  { value: 'Mother', label: 'মা (Mother)' },
  { value: 'Father', label: 'বাবা (Father)' },
  { value: 'Spouse', label: 'স্বামী/স্ত্রী (Spouse)' },
  { value: 'Child', label: 'সন্তান (Child)' },
  { value: 'Grandparent', label: 'দাদা/দাদি/নানা/নানি (Grandparent)' },
  { value: 'Sibling', label: 'ভাই/বোন (Sibling)' },
  { value: 'Other', label: 'অন্যান্য (Other)' },
] as const;

export const AVATAR_COLOR_STYLES: Record<
  string,
  { badge: string; ring: string; bg: string; label: string }
> = {
  teal: {
    badge: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
    ring: 'border-teal-400/50',
    bg: 'from-teal-500 to-cyan-500',
    label: 'Teal',
  },
  emerald: {
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    ring: 'border-emerald-400/50',
    bg: 'from-emerald-500 to-teal-400',
    label: 'Emerald',
  },
  cyan: {
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    ring: 'border-cyan-400/50',
    bg: 'from-cyan-500 to-blue-500',
    label: 'Cyan',
  },
  amber: {
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    ring: 'border-amber-400/50',
    bg: 'from-amber-500 to-orange-500',
    label: 'Amber',
  },
  rose: {
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    ring: 'border-rose-400/50',
    bg: 'from-rose-500 to-pink-500',
    label: 'Rose',
  },
  indigo: {
    badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    ring: 'border-indigo-400/50',
    bg: 'from-indigo-500 to-violet-500',
    label: 'Indigo',
  },
};

export function getAvatarColorStyle(color?: string | null) {
  return AVATAR_COLOR_STYLES[color || 'teal'] || AVATAR_COLOR_STYLES.teal;
}

export function getActiveFamilyProfile(): ActiveFamilyProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(ACTIVE_FAMILY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === 'string' && parsed.id) {
      return parsed as ActiveFamilyProfile;
    }
    return null;
  } catch {
    return null;
  }
}

export function setActiveFamilyProfile(profile: ActiveFamilyProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    if (profile) {
      sessionStorage.setItem(ACTIVE_FAMILY_STORAGE_KEY, JSON.stringify(profile));
    } else {
      sessionStorage.removeItem(ACTIVE_FAMILY_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(FAMILY_PROFILE_CHANGE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function appendFamilyQueryParam(url: string, familyMemberId?: string | null): string {
  const value = familyMemberId ? familyMemberId : 'SELF';
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}familyMemberId=${encodeURIComponent(value)}`;
}
