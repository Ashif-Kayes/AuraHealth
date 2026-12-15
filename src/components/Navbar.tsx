'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  HeartPulse,
  UserCheck,
  FileText,
  Pill,
  ShieldCheck,
  Moon,
  Sun,
  LogOut,
  PlusCircle,
  ArrowLeft,
  AlertTriangle,
  X,
  ChevronRight,
  PhoneCall,
  User,
  ExternalLink,
  Menu,
  Microscope,
  MessageSquare,
  ShoppingBag,
  Building2,
  QrCode,
  Users,
  ChevronDown,
  Check,
  BellRing,
} from 'lucide-react';
import { ActiveFamilyProfile, FamilyMemberData, UserSession } from '@/lib/types';
import DigitalMedicalIdModal from '@/components/DigitalMedicalIdModal';
import { readCachedUser, writeCachedUser } from '@/lib/client-auth-cache';
import {
  FAMILY_PROFILE_CHANGE_EVENT,
  getActiveFamilyProfile,
  getAvatarColorStyle,
  setActiveFamilyProfile,
} from '@/lib/family-profile';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [familyMembers, setFamilyMembers] = useState<FamilyMemberData[]>([]);
  const [activeProfile, setActiveProfile] = useState<ActiveFamilyProfile | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [mounted, setMounted] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [optimisticPath, setOptimisticPath] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [showMedicalIdModal, setShowMedicalIdModal] = useState(false);
  const [requestCounts, setRequestCounts] = useState<{ pending: number; accepted: number; total: number }>({
    pending: 0,
    accepted: 0,
    total: 0,
  });

  // Sync optimistic path and reset navigation progress when path changes
  useEffect(() => {
    setOptimisticPath(pathname);
    setIsNavigating(false);
    setDrawerOpen(false);
    setProfileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  // Escape key to close drawer or profile dropdown
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const refreshFamilyMembers = () => {
    fetch('/api/family')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.members) {
          setFamilyMembers(data.members);
          sessionStorage.setItem('aura_cached_family', JSON.stringify(data.members));
        }
      })
      .catch(() => {});
  };

  const lastReqFetchRef = React.useRef<number>(0);

  const refreshPatientRequests = (force = false) => {
    const nowMs = Date.now();
    if (!force && nowMs - lastReqFetchRef.current < 20000) return;
    lastReqFetchRef.current = nowMs;
    fetch('/api/appointments?summary=1', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.summary) {
          const next = {
            pending: Number(data.summary.pending || 0),
            accepted: Number(data.summary.accepted || 0),
            total: Number(data.summary.total || 0),
          };
          setRequestCounts(next);
          try {
            sessionStorage.setItem('aura_cached_req_counts', JSON.stringify(next));
          } catch {}
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    setMounted(true);
    setActiveProfile(getActiveFamilyProfile());

    // Dark mode state check (FR-19)
    const savedTheme = localStorage.getItem('aura_theme');
    if (savedTheme === 'light') {
      setIsDark(false);
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    } else {
      setIsDark(true);
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    }

    // Read cached user & family immediately for 0ms initial render
    const cachedUser = readCachedUser();
    if (cachedUser) {
      setUser(cachedUser);
    }
    const cachedFamily = sessionStorage.getItem('aura_cached_family');
    if (cachedFamily) {
      try {
        setFamilyMembers(JSON.parse(cachedFamily));
      } catch (e) {}
    }
    const cachedReqCounts = sessionStorage.getItem('aura_cached_req_counts');
    if (cachedReqCounts) {
      try {
        setRequestCounts(JSON.parse(cachedReqCounts));
      } catch (e) {}
    }

    // Immediate prefetch of high-frequency routes + fast staggered prefetch of secondary routes
    router.prefetch('/dashboard');
    router.prefetch('/profile');
    router.prefetch('/doctors');
    router.prefetch('/doctor/profile');
    router.prefetch('/prescriptions');
    const prefetchTimer = setTimeout(() => {
      router.prefetch('/prescriptions/create');
      router.prefetch('/family');
      router.prefetch('/routine');
      router.prefetch('/emergency');
      router.prefetch('/diagnostics');
      router.prefetch('/followup');
      router.prefetch('/pharmacy');
      router.prefetch('/hospitals');
      router.prefetch('/admin');
    }, 120);

    // Single auth check on mount (avoid repetitive round-trips on every route click)
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          setAvatarFailed(false);
          writeCachedUser(data.user);
          if (data.user.role === 'PATIENT') {
            refreshFamilyMembers();
            refreshPatientRequests();
          }
        } else {
          setUser(null);
          writeCachedUser(null);
        }
      })
      .catch(() => {});

    // Listen for custom login/logout events across pages
    const handleAuthChange = () => {
      const parsed = readCachedUser();
      if (parsed) {
        setUser(parsed);
        setAvatarFailed(false);
        if (parsed?.role === 'PATIENT') {
          refreshFamilyMembers();
          refreshPatientRequests();
        }
        fetch('/api/auth/me')
          .then((res) => res.json())
          .then((data) => {
            if (data.user) {
              setUser(data.user);
              setAvatarFailed(false);
            }
          })
          .catch(() => {});
      } else {
        setUser(null);
        setFamilyMembers([]);
        setActiveProfile(null);
        setRequestCounts({ pending: 0, accepted: 0, total: 0 });
      }
    };

    const handleProfileChange = () => {
      setActiveProfile(getActiveFamilyProfile());
      const cachedFam = sessionStorage.getItem('aura_cached_family');
      if (cachedFam) {
        try {
          setFamilyMembers(JSON.parse(cachedFam));
        } catch (e) {}
      }
    };

    const handleReqUpdate = () => refreshPatientRequests(true);

    // Global instant link prefetch on pointer hover/touch + 0ms progress bar on any internal button click
    const prefetchedHrefs = new Set<string>();
    const handlePointerOver = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.('a[href^="/"]') as HTMLAnchorElement | null;
      if (!target) return;
      const href = target.getAttribute('href');
      if (!href || prefetchedHrefs.has(href) || target.target === '_blank') return;
      prefetchedHrefs.add(href);
      router.prefetch(href.split('?')[0]);
    };
    const handleGlobalLinkClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = (e.target as HTMLElement | null)?.closest?.('a[href^="/"]') as HTMLAnchorElement | null;
      if (!target || target.target === '_blank' || target.hasAttribute('download')) return;
      const href = target.getAttribute('href');
      if (href && href !== pathname) {
        setIsNavigating(true);
        setTimeout(() => setIsNavigating(false), 2500);
      }
    };

    window.addEventListener('aura_auth_change', handleAuthChange);
    window.addEventListener('aura_appointments_updated', handleReqUpdate);
    window.addEventListener(FAMILY_PROFILE_CHANGE_EVENT, handleProfileChange);
    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('pointerdown', handlePointerOver, { passive: true });
    document.addEventListener('click', handleGlobalLinkClick, { passive: true });
    return () => {
      clearTimeout(prefetchTimer);
      window.removeEventListener('aura_auth_change', handleAuthChange);
      window.removeEventListener('aura_appointments_updated', handleReqUpdate);
      window.removeEventListener(FAMILY_PROFILE_CHANGE_EVENT, handleProfileChange);
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerdown', handlePointerOver);
      document.removeEventListener('click', handleGlobalLinkClick);
    };
  }, [router]);

  useEffect(() => {
    if (user?.role === 'PATIENT') {
      refreshPatientRequests(false);
    }
  }, [pathname, user?.role]);

  const toggleTheme = () => {
    const nextMode = !isDark;
    setIsDark(nextMode);
    if (nextMode) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      localStorage.setItem('aura_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('aura_theme', 'light');
    }
  };

  const handleLogout = async () => {
    // Instant optimistic logout - zero waiting
    sessionStorage.removeItem('aura_cached_user');
    sessionStorage.removeItem('aura_cached_family');
    sessionStorage.removeItem('aura_admin_doctors');
    sessionStorage.removeItem('aura_admin_analytics');
    sessionStorage.removeItem('aura_cached_routine');
    sessionStorage.removeItem('aura_cached_prescriptions');
    sessionStorage.removeItem('aura_cached_appointments');
    sessionStorage.removeItem('aura_cached_req_counts');
    sessionStorage.removeItem('aura_cached_patient_profile');
    sessionStorage.removeItem('aura_cached_doc_profile');
    sessionStorage.removeItem('aura_cached_doctors');
    sessionStorage.removeItem('aura_cached_doctors_default');
    setActiveFamilyProfile(null);
    setUser(null);
    setFamilyMembers([]);
    setActiveProfile(null);
    setRequestCounts({ pending: 0, accepted: 0, total: 0 });
    setDrawerOpen(false);
    window.dispatchEvent(new Event('aura_auth_change'));
    router.push('/');
    try {
      await fetch('/api/auth/me', { method: 'POST' });
    } catch (e) {}
  };

  useEffect(() => {
    setIsNavigating(false);
    setOptimisticPath('');
    if (pathname !== '/' && !pathname.startsWith('/auth')) {
      const cached = readCachedUser();
      if (cached && !user) {
        setUser(cached);
      }
      if (!user) {
        fetch('/api/auth/me')
          .then((res) => res.json())
          .then((data) => {
            if (data.user) {
              setUser(data.user);
              setAvatarFailed(false);
              writeCachedUser(data.user);
            }
          })
          .catch(() => {});
      }
    }
  }, [pathname]);

  const handleNavClick = (href: string) => {
    setDrawerOpen(false);
    setProfileMenuOpen(false);
    if (pathname !== href) {
      setOptimisticPath(href);
      setIsNavigating(true);
      setTimeout(() => setIsNavigating(false), 3000);
    }
  };

  if (!mounted) return null;

  // Hide top header completely on the home page as requested
  if (pathname === '/') return null;

  // Build role-specific navigation links ONLY when logged in
  interface NavItem {
    href?: string;
    label: string;
    desc: string;
    icon: React.ElementType;
    isSos?: boolean;
    onClick?: () => void;
    badge?: string;
  }

  let navLinks: NavItem[] = [];

  if (user) {
    if (user.role === 'ADMIN') {
      navLinks = [
        { href: '/admin', label: 'Admin Portal', desc: '', icon: ShieldCheck },
        { href: '/doctors', label: 'Doctor Roster', desc: '', icon: UserCheck },
        { href: '/prescriptions', label: 'Prescriptions', desc: '', icon: FileText },
      ];
    } else if (user.role === 'DOCTOR') {
      navLinks = [
        { href: '/dashboard', label: 'Doctor Portal', desc: '', icon: HeartPulse },
        { href: '/doctor/profile', label: 'Profile & Schedule', desc: '', icon: User },
        { href: '/followup', label: 'Follow-up Chat', desc: '', icon: MessageSquare },
        { href: '/prescriptions/create', label: 'Write Prescription', desc: '', icon: PlusCircle },
        { href: '/prescriptions', label: 'Prescriptions', desc: '', icon: FileText },
        { href: '/doctors', label: 'Doctor Network', desc: '', icon: UserCheck },
      ];
    } else {
      // Default: PATIENT
      navLinks = [
        { href: '/dashboard', label: 'Dashboard', desc: '', icon: HeartPulse },
        { href: '/profile', label: 'My Profile & NID', desc: '', icon: User },
        {
          href: '/profile?tab=requests',
          label: 'Booking Requests',
          desc: '',
          icon: BellRing,
          badge:
            requestCounts.pending > 0
              ? `${requestCounts.pending} Pending`
              : requestCounts.accepted > 0
                ? `${requestCounts.accepted} Accepted`
                : undefined,
        },
        {
          href: '/family',
          label: 'Family Profiles',
          desc: '',
          icon: Users,
          badge: `${familyMembers.length + 1}`,
        },
        { href: '/hospitals', label: 'Hospital Beds & ICU', desc: '', icon: Building2 },
        {
          label: 'Medical ID & QR',
          desc: '',
          icon: QrCode,
          onClick: () => {
            setDrawerOpen(false);
            setShowMedicalIdModal(true);
          },
        },
        { href: '/pharmacy', label: 'E-Pharmacy', desc: '', icon: ShoppingBag },
        { href: '/followup', label: 'Follow-up & Triage', desc: '', icon: MessageSquare },
        { href: '/diagnostics', label: 'Lab & AI Diagnostics', desc: '', icon: Microscope },
        { href: '/doctors', label: 'Find Doctors', desc: '', icon: UserCheck },
        { href: '/routine', label: 'Pill-Box Routine', desc: '', icon: Pill },
        { href: '/prescriptions', label: 'Prescriptions', desc: '', icon: FileText },
      ];
    }
  }

  return (
    <>
      {/* Instant Top Loading Bar (0ms perceived responsiveness) */}
      {isNavigating && (
        <div className="fixed top-0 left-0 right-0 z-[100] h-1.5 overflow-hidden pointer-events-none">
          <div className="h-full bg-gradient-to-r from-teal-400 via-cyan-300 to-emerald-400 animate-pulse shadow-lg shadow-cyan-400/80 w-full" />
        </div>
      )}

      {/* Main Top Header */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-xl border-b border-slate-200/90 dark:border-cyan-500/20 bg-white/95 dark:bg-[#071733]/95 text-slate-800 dark:text-slate-100 shadow-sm dark:shadow-none transition-colors duration-200">
        <div className="w-full px-3 sm:px-6 h-16 flex items-center justify-between">
          {/* Left Section: 3-Line Hamburger Menu + Back Button */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* 3-Line Hamburger Menu Button (No text, 3 horizontal lines) */}
            {user && (
              <button
                onClick={() => setDrawerOpen(true)}
                className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-900/80 dark:hover:bg-slate-800 dark:text-cyan-400 border border-slate-200 dark:border-cyan-500/30 transition-all duration-150 active:scale-90 shadow-sm group cursor-pointer select-none shrink-0"
                title="Open Navigation Menu"
                aria-label="Open Navigation Menu"
              >
                <Menu className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform" />
              </button>
            )}

            {/* Back Button */}
            <button
              onClick={() => {
                setIsNavigating(true);
                setTimeout(() => setIsNavigating(false), 3000);
                if (typeof window !== 'undefined' && window.history.length > 1) {
                  router.back();
                } else {
                  router.push(user?.role === 'ADMIN' ? '/admin' : '/dashboard');
                }
              }}
              className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-900/80 dark:hover:bg-slate-800 dark:text-cyan-400 dark:hover:text-cyan-300 border border-slate-200 dark:border-cyan-500/30 transition-all duration-150 active:scale-90 shadow-sm group shrink-0 cursor-pointer select-none"
              title="Go back"
              aria-label="Go back"
            >
              <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform duration-150" />
            </button>
          </div>

          {/* Middle Spacer + Active Family Profile Switcher (for Patient accounts) */}
          <div className="flex-1 flex items-center justify-center sm:justify-start sm:pl-4 px-1 sm:px-2 min-w-0">
            {user?.role === 'PATIENT' && (
              <div className="relative min-w-0">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                  className={`flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl border transition-all duration-150 active:scale-95 cursor-pointer select-none text-xs font-bold max-w-full ${
                    activeProfile
                      ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-800 dark:text-cyan-200 shadow-sm'
                      : 'bg-slate-100/90 dark:bg-slate-900/80 border-slate-200 dark:border-cyan-500/30 text-slate-700 dark:text-slate-200 hover:border-cyan-400/60'
                  }`}
                  title="Switch active family health profile"
                >
                  <div
                    className={`w-6 h-6 rounded-lg bg-gradient-to-tr ${
                      activeProfile ? getAvatarColorStyle(activeProfile.avatarColor).bg : 'from-emerald-500 to-cyan-500'
                    } text-slate-950 font-black text-[11px] flex items-center justify-center shrink-0`}
                  >
                    {(activeProfile?.name || user.name || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:flex flex-col items-start text-left leading-none">
                    <span className="text-[9px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">
                      {activeProfile ? activeProfile.relationship : 'Self Profile'}
                    </span>
                    <span className="text-xs font-extrabold truncate max-w-[110px] md:max-w-[160px]">
                      {activeProfile ? activeProfile.name : user.name}
                    </span>
                  </div>
                  <span className="sm:hidden text-[11px] font-extrabold truncate max-w-[70px]">
                    {activeProfile ? activeProfile.name : 'নিজে'}
                  </span>
                  {familyMembers.some((m) => (m.stats?.overdueMedications?.length ?? 0) > 0) && (
                    <span
                      className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0"
                      title="পরিবারের কারো ওষুধ বাকি আছে"
                    />
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-70 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {profileMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setProfileMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#091833] border border-slate-200 dark:border-cyan-500/30 shadow-2xl z-50 overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-slate-50 dark:bg-slate-900/70">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          প্রোফাইল পরিবর্তন করুন
                        </span>
                        <Link
                          href="/family"
                          prefetch={true}
                          onMouseEnter={() => router.prefetch('/family')}
                          onClick={() => handleNavClick('/family')}
                          className="text-[11px] font-bold text-teal-600 dark:text-cyan-400 hover:underline"
                        >
                          Manage Hub →
                        </Link>
                      </div>

                      <div className="p-1.5 max-h-64 overflow-y-auto space-y-1">
                        {/* Primary Self option */}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFamilyProfile(null);
                            setProfileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition-all cursor-pointer ${
                            !activeProfile
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                              : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-emerald-500 to-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                              {user.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold block truncate">{user.name}</span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                                নিজে (Primary Account)
                              </span>
                            </div>
                          </div>
                          {!activeProfile && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                        </button>

                        {/* Family Members */}
                        {familyMembers.map((member) => {
                          const style = getAvatarColorStyle(member.avatarColor);
                          const isSelected = activeProfile?.id === member.id;
                          const overdueCount = member.stats?.overdueMedications?.length ?? 0;
                          return (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => {
                                setActiveFamilyProfile({
                                  id: member.id,
                                  name: member.name,
                                  relationship: member.relationship,
                                  avatarColor: member.avatarColor,
                                  age: member.age,
                                  bloodGroup: member.bloodGroup,
                                });
                                setProfileMenuOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30'
                                  : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className={`w-7 h-7 rounded-lg bg-gradient-to-tr ${style.bg} text-slate-950 font-black text-xs flex items-center justify-center shrink-0`}
                                >
                                  {member.name.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <span className="text-xs font-bold block truncate">{member.name}</span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                                    {member.relationship}
                                    {member.bloodGroup ? ` • ${member.bloodGroup}` : ''}
                                    {overdueCount > 0 ? ` • ⚠️ ${overdueCount} ওষুধ বাকি` : ''}
                                  </span>
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      <div className="p-2 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-900/50">
                        <Link
                          href="/family"
                          prefetch={true}
                          onMouseEnter={() => router.prefetch('/family')}
                          onClick={() => handleNavClick('/family')}
                          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 transition-all"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>পরিবার কেয়ার হাব ও নতুন সদস্য যোগ</span>
                        </Link>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Section: Patient Info & at the VERY FAR RIGHT CORNER: Dark Mode Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
            {/* Patient Name on Top, Logout Option directly underneath */}
            {user && (
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex flex-col items-end text-right">
                  {/* Patient Name & Role Badge (Hidden on narrow <640px phones to prevent header overflow; visible inside drawer) */}
                  <div className="hidden sm:flex items-center gap-2">
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight tracking-tight truncate max-w-[150px] md:max-w-none">
                      {user.name}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-teal-600 dark:text-cyan-400 bg-teal-50 dark:bg-cyan-500/10 px-2 py-0.5 rounded-md border border-teal-500/20 dark:border-cyan-500/30">
                      {user.role}
                    </span>
                  </div>

                  {/* Logout Button */}
                  <button
                    onClick={handleLogout}
                    title="Log out of AuraHealth"
                    className="flex items-center gap-1 sm:gap-1.5 sm:mt-1 px-2 py-1.5 sm:p-0 rounded-xl sm:rounded-none bg-rose-500/10 sm:bg-transparent border border-rose-500/25 sm:border-0 text-xs sm:text-sm font-bold text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 hover:underline transition-all duration-150 active:scale-95 cursor-pointer select-none"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </div>

                {/* Patient Request Status Icon -> Opens Booking Requests Option inside Profile */}
                {user.role === 'PATIENT' && (
                  <Link
                    href="/profile?tab=requests"
                    prefetch={true}
                    title={
                      requestCounts.pending > 0
                        ? `${requestCounts.pending} request pending doctor approval`
                        : requestCounts.accepted > 0
                          ? `${requestCounts.accepted} request accepted`
                          : 'View booking request status'
                    }
                    className={`relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl border transition-all duration-150 active:scale-95 shrink-0 ${
                      requestCounts.pending > 0
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-500 dark:text-amber-300 hover:bg-amber-500/25'
                        : requestCounts.accepted > 0
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-slate-100 dark:bg-slate-900/80 border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <BellRing className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                    {requestCounts.pending > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center shadow-sm">
                        {requestCounts.pending}
                      </span>
                    )}
                    {requestCounts.pending === 0 && requestCounts.accepted > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black flex items-center justify-center shadow-sm">
                        {requestCounts.accepted}
                      </span>
                    )}
                  </Link>
                )}

                {/* User Avatar Circle -> Opens Profile Settings */}
                <Link
                  href={user.role === 'DOCTOR' ? '/doctor/profile' : user.role === 'ADMIN' ? '/admin' : '/profile'}
                  prefetch={true}
                  title="Open Profile"
                  className="hidden sm:block shrink-0"
                >
                  {user.avatar && !avatarFailed ? (
                    <img
                      src={user.avatar}
                      alt={user.name || 'Profile'}
                      onError={() => setAvatarFailed(true)}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl object-cover shadow-md border border-teal-400/40 bg-slate-900 hover:brightness-110 transition-all"
                    />
                  ) : (
                    <div className="flex w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-teal-500 to-cyan-500 text-slate-950 font-black text-sm items-center justify-center shadow-md select-none border border-teal-400/30 hover:brightness-110 transition-all">
                      {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                  )}
                </Link>
              </div>
            )}

            {/* Dark / Light Mode Toggle - Located at the Absolute Far Right Corner */}
            <button
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border border-slate-200 dark:border-cyan-500/30 hover:border-slate-300 dark:hover:border-cyan-400/60 bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-all duration-150 active:scale-90 shadow-sm cursor-pointer select-none shrink-0"
            >
              {isDark ? (
                <Sun className="w-5 h-5 text-amber-400 shrink-0" />
              ) : (
                <Moon className="w-5 h-5 text-indigo-600 shrink-0" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Left Slide-out Navigation Drawer / Sidebar */}
      {user && (
        <>
          {/* Backdrop Overlay */}
          <div
            className={`fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 transition-opacity duration-200 ${
              drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Left Slide-out Panel */}
          <aside
            className={`fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] bg-white dark:bg-[#071328] border-r border-slate-200 dark:border-cyan-500/20 shadow-2xl flex flex-col justify-between transform transition-transform duration-200 ease-out ${
              drawerOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
            aria-label="Navigation Sidebar"
          >
            {/* Drawer Top Header */}
            <div className="p-5 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl overflow-hidden bg-white p-0.5 shadow-sm border border-slate-200 dark:border-cyan-400/40 flex items-center justify-center">
                  <img src="/images/medical-logo-cross.jpg" alt="AuraHealth" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
                    Aura<span className="text-teal-600 dark:text-cyan-400">Health</span>
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    Personal Health Suite
                  </p>
                </div>
              </div>

              {/* Close Drawer Button */}
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                title="Close Menu (Esc)"
                aria-label="Close Menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Patient / Doctor Info Card inside Drawer */}
            <div className="p-4 mx-4 mt-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/5 flex items-center gap-3">
              {user.avatar && !avatarFailed ? (
                <img
                  src={user.avatar}
                  alt={user.name || 'Profile'}
                  onError={() => setAvatarFailed(true)}
                  className="w-10 h-10 rounded-xl object-cover shadow-sm shrink-0 border border-teal-400/30 bg-slate-900"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-500 text-slate-950 font-bold text-sm flex items-center justify-center shadow-sm shrink-0">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'P'}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {user.name}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                    {user.role} Verified
                  </span>
                </div>
              </div>
            </div>

            {/* High-Priority SOS Emergency Quick Access at the VERY TOP of Drawer (Patients Only) */}
            {user.role === 'PATIENT' && (
              <div className="px-4 pt-3">
                <Link
                  href="/emergency"
                  prefetch={true}
                  onMouseEnter={() => router.prefetch('/emergency')}
                  onTouchStart={() => router.prefetch('/emergency')}
                  onClick={() => handleNavClick('/emergency')}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white shadow-lg shadow-red-600/35 border border-red-400/50 hover:brightness-110 active:scale-95 transition-all group select-none cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-black tracking-wide">🚨 SOS জরুরি সেবা</span>
                        <span className="flex h-2 w-2 relative shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-90"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                        </span>
                      </div>
                      <span className="text-[11px] text-red-100 font-semibold block">
                        তাৎক্ষণিক ইমার্জেন্সি ব্রডকাস্ট
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-white/80 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            )}

            {/* Navigation Menu Items */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2 no-scrollbar">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3 pb-1">
                Main Navigation
              </div>

              {navLinks.map((item) => {
                const Icon = item.icon;
                const currentActive = item.href ? (optimisticPath || pathname) === item.href : false;

                if (item.onClick) {
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="w-full flex items-center justify-between p-3 rounded-2xl transition-all duration-150 active:scale-98 cursor-pointer select-none text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold leading-tight block">{item.label}</span>
                            {item.badge && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-600 dark:text-cyan-400">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          {item.desc && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                              {item.desc}
                            </p>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                }

                if (item.isSos) {
                  return (
                    <Link
                      key={item.href || item.label}
                      href={item.href || '#'}
                      prefetch={true}
                      onMouseEnter={() => item.href && router.prefetch(item.href)}
                      onTouchStart={() => item.href && router.prefetch(item.href)}
                      onClick={() => item.href && handleNavClick(item.href)}
                      className={`flex items-center justify-between p-3 rounded-2xl transition-all duration-150 active:scale-98 cursor-pointer select-none ${
                        currentActive
                          ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30 border border-rose-500'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:border-rose-500/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            currentActive
                              ? 'bg-white/20 text-white'
                              : 'bg-rose-600/20 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          <Icon className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold leading-tight">{item.label}</span>
                            <span className="flex h-2 w-2 relative shrink-0">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                            </span>
                          </div>
                          <p
                            className={`text-[10px] mt-0.5 line-clamp-1 ${
                              currentActive ? 'text-rose-100' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.desc}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          currentActive ? 'text-white' : 'text-rose-400'
                        }`}
                      />
                    </Link>
                  );
                }

                return (
                  <Link
                    key={item.href || item.label}
                    href={item.href || '#'}
                    prefetch={true}
                    onMouseEnter={() => item.href && router.prefetch(item.href)}
                    onTouchStart={() => item.href && router.prefetch(item.href)}
                    onClick={() => item.href && handleNavClick(item.href)}
                    className={`flex items-center justify-between p-3 rounded-2xl transition-all duration-150 active:scale-98 cursor-pointer select-none ${
                      currentActive
                        ? 'bg-teal-50 dark:bg-cyan-500/15 text-slate-900 dark:text-cyan-300 font-bold border border-teal-500/40 dark:border-cyan-500/50 shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          currentActive
                            ? 'bg-teal-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-sm'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs font-bold leading-tight block">{item.label}</span>
                        {item.desc && (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {item.desc}
                          </p>
                        )}
                      </div>
                    </div>
                    {currentActive && (
                      <ChevronRight className="w-4 h-4 text-teal-600 dark:text-cyan-400 shrink-0" />
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Drawer Footer with Emergency Hotlines & Logout */}
            <div className="p-4 border-t border-slate-200/80 dark:border-white/10 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wide flex items-center gap-1">
                    <PhoneCall className="w-3 h-3" />
                    জরুরি হটলাইন (২৪/৭)
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                  <a href="tel:999" className="hover:text-rose-500 transition-colors">
                    ৯৯৯ (পুলিশ/অ্যাম্বুলেন্স)
                  </a>
                  <span className="text-slate-400">•</span>
                  <a href="tel:16263" className="hover:text-rose-500 transition-colors">
                    ১৬২৬৩ (স্বাস্থ্য বাতায়ন)
                  </a>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 transition-all active:scale-95 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out of AuraHealth</span>
              </button>
            </div>
          </aside>
        </>
      )}

      {/* Global Digital Medical ID & Live QR Modal */}
      {user && (
        <DigitalMedicalIdModal
          user={user}
          isOpen={showMedicalIdModal}
          onClose={() => setShowMedicalIdModal(false)}
        />
      )}
    </>
  );
}
