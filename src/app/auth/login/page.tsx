'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { LogIn, Lock, Mail, AlertCircle, CheckCircle2, Eye, EyeOff, History, X } from 'lucide-react';
import {
  getSavedLoginEmails,
  removeSavedLoginEmail,
  SavedLoginEmail,
  saveLoginEmail,
} from '@/lib/saved-emails';
import { writeCachedUser } from '@/lib/client-auth-cache';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRole = searchParams.get('role');
  const isRegisteredSuccess = searchParams.get('registered') === 'success';

  const [selectedRole, setSelectedRole] = useState<'PATIENT' | 'DOCTOR' | 'ADMIN'>('PATIENT');
  const [email, setEmail] = useState('');
  const [savedEmails, setSavedEmails] = useState<SavedLoginEmail[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const emailBoxRef = useRef<HTMLDivElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState(
    isRegisteredSuccess ? 'Registration successful! Please sign in with your email and password.' : ''
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSavedEmails(getSavedLoginEmails());
    // Prefetch target portals while user fills credentials for 0ms post-login transition
    [
      '/dashboard',
      '/admin',
      '/doctors',
      '/prescriptions',
      '/family',
      '/routine',
      '/emergency',
      '/diagnostics',
      '/pharmacy',
      '/hospitals',
      '/followup',
    ].forEach((route) => router.prefetch(route));
  }, [router]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (emailBoxRef.current && !emailBoxRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
        setHighlightedIdx(-1);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (requestedRole === 'ADMIN') {
      setSelectedRole('ADMIN');
    } else if (requestedRole === 'DOCTOR') {
      setSelectedRole('DOCTOR');
    } else if (requestedRole === 'PATIENT') {
      setSelectedRole('PATIENT');
    }

    if (searchParams.get('registered') === 'success') {
      setSuccessNotice('Registration successful! Please sign in with your email and password.');
    }
  }, [requestedRole, searchParams]);

  const handleRoleSelect = (role: 'PATIENT' | 'DOCTOR' | 'ADMIN') => {
    setError('');
    setSuccessNotice('');
    setSelectedRole(role);
    // Strict requirement: NEVER autofill credentials for any role!
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessNotice('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role: selectedRole }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed. Please check credentials.');
        setLoading(false);
        return;
      }

      if (data.user) {
        setSavedEmails(saveLoginEmail(data.user.email || email, data.user.role || selectedRole));
        writeCachedUser(data.user);
        window.dispatchEvent(new Event('aura_auth_change'));

        // Pre-warm dashboard / admin caches in parallel with route transition
        if (data.user.role === 'ADMIN') {
          void fetch('/api/admin/doctors')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.doctors) {
                try { sessionStorage.setItem('aura_admin_doctors', JSON.stringify(d.doctors)); } catch {}
              }
            })
            .catch(() => {});
          void fetch('/api/admin/analytics')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d) {
                try { sessionStorage.setItem('aura_admin_analytics', JSON.stringify(d)); } catch {}
              }
            })
            .catch(() => {});
        } else {
          void fetch('/api/appointments')
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (d?.appointments) {
                const key = data.user.role === 'PATIENT' ? 'aura_cached_appointments_SELF' : 'aura_cached_appointments';
                try { sessionStorage.setItem(key, JSON.stringify(d.appointments)); } catch {}
              }
            })
            .catch(() => {});
          if (data.user.role === 'PATIENT') {
            void fetch('/api/vitals')
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (d?.vitals) {
                  try { sessionStorage.setItem('aura_cached_vitals_SELF', JSON.stringify(d.vitals)); } catch {}
                }
              })
              .catch(() => {});
            void fetch('/api/vault')
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (d?.documents) {
                  try { sessionStorage.setItem('aura_cached_vault_SELF', JSON.stringify(d.documents)); } catch {}
                }
              })
              .catch(() => {});
          }
        }
      }

      if (data.user?.role === 'ADMIN') {
        router.replace('/admin');
      } else {
        router.replace('/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Network error occurred.');
      setLoading(false);
    }
  };

  const trimmedQuery = email.trim().toLowerCase();
  const matchingSuggestions = savedEmails
    .filter((item) => {
      if (!trimmedQuery) return true;
      return item.email.toLowerCase().includes(trimmedQuery) && item.email.toLowerCase() !== trimmedQuery;
    })
    .sort((a, b) => {
      if (!trimmedQuery) return 0;
      const aStarts = a.email.toLowerCase().startsWith(trimmedQuery) ? 0 : 1;
      const bStarts = b.email.toLowerCase().startsWith(trimmedQuery) ? 0 : 1;
      return aStarts - bStarts;
    });

  const handleSelectSuggestion = (selectedEmail: string) => {
    setEmail(selectedEmail);
    setShowSuggestions(false);
    setHighlightedIdx(-1);
    passwordInputRef.current?.focus();
  };

  const handleRemoveSuggestion = (e: React.MouseEvent, targetEmail: string) => {
    e.preventDefault();
    e.stopPropagation();
    setSavedEmails(removeSavedLoginEmail(targetEmail));
  };

  const handleEmailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || matchingSuggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % matchingSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? matchingSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIdx >= 0 && matchingSuggestions[highlightedIdx]) {
      e.preventDefault();
      handleSelectSuggestion(matchingSuggestions[highlightedIdx].email);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setHighlightedIdx(-1);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8 sm:py-16 bg-[#f8fafc] dark:bg-[#071733] bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] text-slate-800 dark:text-slate-100 transition-colors duration-300">
      {/* Soft Ambient Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-teal-500/5 dark:bg-cyan-500/10 blur-[140px] rounded-full pointer-events-none transition-all duration-300" />

      {/* Professional Medical Sign-in Card */}
      <div className="w-full max-w-xl p-8 sm:p-10 rounded-3xl bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-cyan-500/30 shadow-[0_25px_60px_rgba(0,0,0,0.08)] dark:shadow-2xl dark:shadow-cyan-950/70 relative z-10 transition-all duration-300">
        <div className="text-center mb-7 sm:mb-9">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-white p-1.5 border-2 border-teal-500/40 dark:border-cyan-400/50 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-teal-500/10">
            <img src="/images/medical-logo-stethoscope.jpg" alt="AuraHealth" className="w-full h-full object-contain" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">Sign in to AuraHealth</h2>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 mt-2 font-normal">
            Access your personal health intelligence suite & digital clinic
          </p>
        </div>

        {/* Role Options: Patient, Doctor, Admin */}
        <div className="mb-7 p-4 sm:p-4.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 transition-colors">
          <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-3 text-center">
            Sign In Option
          </span>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => handleRoleSelect('PATIENT')}
              className={`py-3 sm:py-3.5 px-3 rounded-2xl font-bold text-sm sm:text-base transition-all text-center shadow-sm cursor-pointer active:scale-95 border ${
                selectedRole === 'PATIENT'
                  ? 'bg-teal-600 text-white border-teal-600 shadow-md shadow-teal-600/30'
                  : 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 border-teal-200 dark:border-teal-500/40'
              }`}
            >
              Patient
            </button>
            <button
              type="button"
              onClick={() => handleRoleSelect('DOCTOR')}
              className={`py-3 sm:py-3.5 px-3 rounded-2xl font-bold text-sm sm:text-base transition-all text-center shadow-sm cursor-pointer active:scale-95 border ${
                selectedRole === 'DOCTOR'
                  ? 'bg-cyan-600 text-white border-cyan-600 shadow-md shadow-cyan-600/30'
                  : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 border-cyan-200 dark:border-cyan-500/40'
              }`}
            >
              Doctor
            </button>
            <button
              type="button"
              onClick={() => handleRoleSelect('ADMIN')}
              className={`py-3 sm:py-3.5 px-3 rounded-2xl font-bold text-sm sm:text-base transition-all text-center shadow-sm cursor-pointer active:scale-95 border ${
                selectedRole === 'ADMIN'
                  ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-600/30'
                  : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/60 border-purple-200 dark:border-purple-500/40'
              }`}
            >
              Admin
            </button>
          </div>
        </div>

        {successNotice && (
          <div className="p-4 mb-6 rounded-2xl border text-sm sm:text-base flex items-start gap-3 shadow-sm transition-all bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span className="leading-relaxed font-medium">{successNotice}</span>
          </div>
        )}

        {error && (
          <div
            className={`p-4 mb-6 rounded-2xl border text-sm sm:text-base flex items-start gap-3 shadow-sm transition-all ${
              error.toLowerCase().includes('waiting for admin approval')
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300'
                : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400'
            }`}
          >
            <AlertCircle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                error.toLowerCase().includes('waiting for admin approval')
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-red-500'
              }`}
            />
            <div className="space-y-1">
              {error.toLowerCase().includes('waiting for admin approval') && (
                <div className="font-extrabold text-xs sm:text-sm uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Account Status: Pending Approval
                </div>
              )}
              <span className="leading-relaxed block">{error}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div ref={emailBoxRef}>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-slate-400 dark:text-slate-500 absolute left-3.5 top-4 pointer-events-none" />
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onFocus={() => {
                  if (savedEmails.length > 0) setShowSuggestions(true);
                }}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setShowSuggestions(true);
                  setHighlightedIdx(-1);
                }}
                onKeyDown={handleEmailKeyDown}
                placeholder={selectedRole === 'ADMIN' ? 'Enter admin email' : 'you@domain.com'}
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white focus:dark:bg-slate-800 focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-600/20 dark:focus:ring-cyan-500/20 text-base font-medium transition-all"
                required
              />

              {showSuggestions && matchingSuggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Saved login emails"
                  className="absolute left-0 right-0 mt-1.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-cyan-500/40 shadow-2xl z-30 overflow-hidden"
                >
                  <div className="px-3.5 py-2 border-b border-slate-100 dark:border-white/10 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 bg-slate-50/80 dark:bg-slate-900/60">
                    <History className="w-3.5 h-3.5 text-teal-500 dark:text-cyan-400" />
                    <span>আগে ব্যবহৃত ইমেইল (ক্লিক করে বেছে নিন)</span>
                  </div>
                  <div className="max-h-52 overflow-y-auto py-1">
                    {matchingSuggestions.map((item, idx) => (
                      <div
                        key={item.email}
                        role="option"
                        aria-selected={highlightedIdx === idx}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(item.email);
                        }}
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer transition-colors ${
                          highlightedIdx === idx
                            ? 'bg-teal-50 dark:bg-cyan-500/20 text-teal-800 dark:text-cyan-200'
                            : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Mail className="w-4 h-4 text-teal-600 dark:text-cyan-400 shrink-0" />
                          <span className="text-sm font-semibold truncate">{item.email}</span>
                          {item.role && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                              {item.role}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onMouseDown={(e) => handleRemoveSuggestion(e, item.email)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
                          title="সাজেশন থেকে মুছুন"
                          aria-label={`Remove ${item.email}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-400 dark:text-slate-500 absolute left-3.5 top-4" />
              <input
                ref={passwordInputRef}
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-12 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white focus:dark:bg-slate-800 focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-600/20 dark:focus:ring-cyan-500/20 text-base font-medium transition-all"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3.5 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-2xl font-bold text-base sm:text-lg bg-gradient-to-r from-teal-600 via-cyan-600 to-blue-600 text-white hover:brightness-105 shadow-xl shadow-teal-600/25 transition-all flex items-center justify-center gap-2.5 active:scale-98 cursor-pointer mt-2"
          >
            <LogIn className="w-5 h-5 stroke-[2.5]" />
            <span>{loading ? 'Signing In...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="text-center mt-7 sm:mt-8 text-sm sm:text-base text-slate-500 dark:text-slate-400">
          Do not have an account?{' '}
          <Link href="/auth/register" prefetch={true} className="font-bold text-teal-600 dark:text-cyan-400 hover:underline active:opacity-70 cursor-pointer">
            Register as Patient or Doctor
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading sign in...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
