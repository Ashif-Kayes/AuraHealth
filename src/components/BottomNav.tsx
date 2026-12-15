'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { HeartPulse, UserCheck, Pill, FileText, ShieldCheck, PlusCircle, Users } from 'lucide-react';
import { UserSession } from '@/lib/types';
import { readCachedUser, writeCachedUser } from '@/lib/client-auth-cache';

export default function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    const syncAuth = () => {
      setUser(readCachedUser());
    };

    // 0ms instant hydrate from cache (Navbar handles /api/auth/me refresh to avoid duplicate DB calls)
    const cached = readCachedUser();
    setUser(cached);

    if (!cached) {
      fetch('/api/auth/me')
        .then((res) => res.json())
        .then((data) => {
          if (data.user) {
            setUser(data.user);
            writeCachedUser(data.user);
          } else {
            setUser(null);
          }
        })
        .catch(() => setUser(null));
    }

    window.addEventListener('aura_auth_change', syncAuth);
    return () => window.removeEventListener('aura_auth_change', syncAuth);
  }, []);

  useEffect(() => {
    if (!user) return;
    ['/dashboard', '/family', '/doctors', '/routine', '/prescriptions', '/prescriptions/create', '/admin'].forEach(
      (r) => router.prefetch(r)
    );
  }, [user, router]);

  // Hide bottom nav completely if unauthenticated (e.g. on landing page)
  if (!user) return null;

  let items = [
    { href: '/dashboard', label: 'Vitals', icon: HeartPulse },
    { href: '/family', label: 'Family', icon: Users },
    { href: '/doctors', label: 'Doctors', icon: UserCheck },
    { href: '/routine', label: 'Routine', icon: Pill },
    { href: '/prescriptions', label: 'Rx Vault', icon: FileText },
  ];

  if (user.role === 'DOCTOR') {
    items = [
      { href: '/dashboard', label: 'Consults', icon: HeartPulse },
      { href: '/prescriptions/create', label: 'Write Rx', icon: PlusCircle },
      { href: '/prescriptions', label: 'Prescriptions', icon: FileText },
      { href: '/doctors', label: 'Doctors', icon: UserCheck },
    ];
  } else if (user.role === 'ADMIN') {
    items = [
      { href: '/admin', label: 'Admin Portal', icon: ShieldCheck },
      { href: '/doctors', label: 'Doctors', icon: UserCheck },
      { href: '/prescriptions', label: 'Prescriptions', icon: FileText },
    ];
  }

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#071733]/95 backdrop-blur-2xl border-t border-slate-200/90 dark:border-cyan-500/20 px-2 py-1.5 shadow-[0_-4px_25px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_25px_rgba(0,0,0,0.5)] transition-colors duration-300"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = (pendingHref || pathname) === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onMouseEnter={() => router.prefetch(item.href)}
              onTouchStart={() => router.prefetch(item.href)}
              onClick={() => {
                if (pathname !== item.href) setPendingHref(item.href);
              }}
              className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-2xl transition-all duration-100 active:scale-90 cursor-pointer select-none ${
                isActive
                  ? 'text-teal-700 bg-teal-50 dark:text-cyan-400 dark:bg-cyan-950/60 font-bold border border-teal-200/80 dark:border-cyan-500/40 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800'
              }`}
            >
              <Icon className="w-5 h-5 mb-1" />
              <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
