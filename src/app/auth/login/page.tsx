'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { LogIn, Lock, Mail, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRole = searchParams.get('role');
  const isRegisteredSuccess = searchParams.get('registered') === 'success';

  const [selectedRole, setSelectedRole] = useState<'PATIENT' | 'DOCTOR' | 'ADMIN'>('PATIENT');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState(
    isRegisteredSuccess ? 'Registration successful! Please sign in with your email and password.' : ''
  );
  const [loading, setLoading] = useState(false);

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
        return;
      }

      if (data.user) {
        sessionStorage.setItem('aura_cached_user', JSON.stringify(data.user));
        window.dispatchEvent(new Event('aura_auth_change'));
      }

      if (data.user?.role === 'ADMIN') {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Network error occurred.');
    } finally {
      setLoading(false);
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
          <div>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-slate-400 dark:text-slate-500 absolute left-3.5 top-4" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={selectedRole === 'ADMIN' ? 'Enter admin email' : 'you@domain.com'}
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white focus:dark:bg-slate-800 focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-600/20 dark:focus:ring-cyan-500/20 text-base font-medium transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-400 dark:text-slate-500 absolute left-3.5 top-4" />
              <input
                type={showPassword ? 'text' : 'password'}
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
