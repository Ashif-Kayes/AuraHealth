'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LogIn,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  HeartPulse,
  Stethoscope,
  Activity,
  FileText,
} from 'lucide-react';
import { UserSession } from '@/lib/types';

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [activeTab, setActiveTab] = useState<number>(0);

  useEffect(() => {
    // Prefetch primary entry routes so every button transitions instantaneously
    router.prefetch('/auth/login');
    router.prefetch('/auth/register');
    router.prefetch('/dashboard');
    router.prefetch('/admin');

    try {
      const cached = sessionStorage.getItem('aura_cached_user');
      if (cached) setUser(JSON.parse(cached));
    } catch (e) {}

    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          try {
            sessionStorage.setItem('aura_cached_user', JSON.stringify(data.user));
          } catch (e) {}
        }
      })
      .catch(() => {});
  }, [router]);

  const features = [
    {
      title: 'BMDC Telemedicine',
      bengali: 'বিশেষজ্ঞ ডাক্তারের সাথে ভিডিও কনসালটেশন',
      desc: 'Encrypted HD WebRTC video consultations with certified physician specialists.',
      icon: Stethoscope,
      accent: 'text-cyan-400',
      badge: 'BMDC Verified',
    },
    {
      title: 'Vitals & Anatomical Map',
      bengali: 'লাইভ ভাইটাল ট্র্যাকিং ও এনাটমিকাল বডি ম্যাপ',
      desc: 'Log blood pressure, glucose, and weight with anatomical symptom triage.',
      icon: HeartPulse,
      accent: 'text-emerald-400',
      badge: 'Real-Time Sync',
    },
    {
      title: 'E-Prescription Vault',
      bengali: 'ডিজিটাল প্রেসক্রিপশন ও ওষুধ রুটিন',
      desc: 'Official downloadable PDF prescriptions and medication routine alerts.',
      icon: FileText,
      accent: 'text-teal-300',
      badge: 'Official PDF',
    },
  ];

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-x-hidden bg-[#071733] text-slate-100 selection:bg-cyan-500 selection:text-slate-950">
      
      {/* ======================================================== */}
      {/* PURE MEDICAL BACKGROUND (High-Tech Smart Hospital Room)  */}
      {/* ======================================================== */}
      {/* Background Layer 1: Futuristic Medical Telemetry & Hospital Room */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none transition-all duration-700"
        style={{ backgroundImage: `url('/images/medical-bg-user.jpg')` }}
      />

      {/* Cinematic Medical Gradient Overlay for Perfect Legibility */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#06142e]/75 via-[#07193a]/60 to-[#051126]/85 pointer-events-none" />

      {/* Medical Cyan/Blue Radial Lighting Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[750px] h-[500px] bg-cyan-500/10 blur-[150px] rounded-full pointer-events-none -z-10" />
      <div className="absolute bottom-10 left-10 w-[400px] h-[400px] bg-blue-600/15 blur-[140px] rounded-full pointer-events-none -z-10" />

      {/* ======================================================== */}
      {/* MAIN BODY: Pure Aesthetic Medical Interactive Card       */}
      {/* ======================================================== */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-16 z-10 w-full">
        <div className="w-full max-w-4xl mx-auto text-center space-y-6 sm:space-y-8">
          
          {/* Medical Heart & Cross Logo Badge */}
          <div className="inline-flex items-center gap-3 sm:gap-3.5 p-2 sm:p-2.5 pr-4 sm:pr-6 rounded-full bg-slate-900/85 border border-cyan-400/40 backdrop-blur-xl shadow-2xl shadow-cyan-950/60 max-w-full">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-white p-1 border-2 border-cyan-400/60 flex items-center justify-center shrink-0 shadow-lg">
              <img
                src="/images/medical-logo-stethoscope.jpg"
                alt="AuraHealth Medical Symbol"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-left">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-sm sm:text-base md:text-lg font-extrabold text-white tracking-wide">AuraHealth</span>
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping inline-block" />
              </div>
              <span className="text-[11px] sm:text-xs md:text-sm text-cyan-300 font-semibold tracking-wide block">
                Personal Health Intelligence Suite
              </span>
            </div>
          </div>

          {/* Aesthetic Main Headlines with Clear, Prominent Typography */}
          <div className="space-y-3 sm:space-y-4 px-2">
            <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tight text-white leading-tight">
              Aura<span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 bg-clip-text text-transparent">Health</span>
            </h1>
            <p className="text-lg sm:text-2xl lg:text-3xl text-cyan-200 font-bold tracking-wide">
              সুস্থ জীবনের প্রত্যয়ে — আধুনিক চিকিৎসাবিজ্ঞান ও প্রযুক্তি।
            </p>
            <p className="max-w-2xl mx-auto text-sm sm:text-base lg:text-lg text-slate-200 font-normal leading-relaxed">
              An aesthetic digital health sanctuary uniting certified BMDC telemedicine, interactive anatomical symptom triage, dynamic vitals tracking, and encrypted e-prescriptions in one peaceful interface.
            </p>
          </div>

          {/* Single Action Area (Sign In & Register) */}
          <div className="pt-2 px-2 sm:px-0">
            {user ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-cyan-950/70 border border-cyan-400/50 backdrop-blur-md max-w-lg mx-auto shadow-2xl">
                <p className="text-xs sm:text-sm md:text-base text-slate-200 mb-3">
                  Signed in as <span className="font-bold text-white">{user.name}</span>{' '}
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs uppercase font-bold border border-cyan-500/40">
                    {user.role}
                  </span>
                </p>
                <Link
                  href={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
                  prefetch={true}
                  className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl font-bold text-sm sm:text-base bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 hover:brightness-110 shadow-lg shadow-cyan-500/30 transition-all active:scale-95 cursor-pointer"
                >
                  <span>Enter Your {user.role === 'ADMIN' ? 'Admin Portal' : 'Health Portal'}</span>
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 max-w-lg mx-auto w-full">
                <Link
                  href="/auth/login"
                  prefetch={true}
                  className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2.5 px-6 sm:px-10 py-3.5 sm:py-4 rounded-2xl font-bold text-base sm:text-lg bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-400 text-slate-950 hover:brightness-110 shadow-2xl shadow-cyan-500/30 active:scale-95 transition-all cursor-pointer"
                >
                  <LogIn className="w-5 h-5 stroke-[2.5]" />
                  <span>Sign In to AuraHealth</span>
                  <ArrowRight className="w-5 h-5" />
                </Link>

                <Link
                  href="/auth/register"
                  prefetch={true}
                  className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2.5 px-6 sm:px-8 py-3.5 sm:py-4 rounded-2xl font-semibold text-base sm:text-lg bg-slate-900/90 hover:bg-slate-800 text-white border-2 border-cyan-400/40 backdrop-blur-md active:scale-95 transition-all cursor-pointer"
                >
                  <UserPlus className="w-5 h-5 text-cyan-400" />
                  <span>Create Account</span>
                </Link>
              </div>
            )}
          </div>

          {/* Interactive Feature Pills */}
          <div className="pt-2 sm:pt-4 px-2 sm:px-0">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 text-left max-w-3xl mx-auto">
              {features.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = activeTab === idx;
                return (
                  <div
                    key={idx}
                    onClick={() => setActiveTab(idx)}
                    className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer backdrop-blur-xl active:scale-98 ${
                      isSelected
                        ? 'bg-slate-900/95 border-cyan-400/70 shadow-xl shadow-cyan-950/70'
                        : 'bg-slate-900/60 border-white/15 hover:border-cyan-400/40 hover:bg-slate-900/80'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2.5 sm:mb-3">
                      <div className={`p-2 sm:p-2.5 rounded-xl bg-cyan-500/15 ${item.accent}`}>
                        <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <span className="text-[11px] sm:text-xs font-bold text-cyan-300 bg-cyan-500/15 px-2.5 py-0.5 sm:py-1 rounded-full border border-cyan-500/30">
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base md:text-lg font-bold text-white mb-0.5 sm:mb-1">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-cyan-200/90 font-medium mb-1">{item.bengali}</p>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Medical Trust Assurance */}
          <div className="inline-flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs sm:text-sm md:text-base text-slate-300 font-medium pt-2 sm:pt-3 px-2">
            <span className="flex items-center gap-1.5 sm:gap-2 text-cyan-300 font-semibold">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
              BMDC Verified Standards
            </span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="flex items-center gap-1.5 sm:gap-2 text-emerald-300 font-semibold">
              <Activity className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />
              Live Health Synchronization
            </span>
          </div>

        </div>
      </main>

      {/* ======================================================== */}
      {/* MINIMAL CLEAN MEDICAL FOOTER                             */}
      {/* ======================================================== */}
      <footer className="w-full border-t border-cyan-500/20 py-4 sm:py-5 px-4 bg-[#051124]/95 backdrop-blur-md text-center z-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-xs sm:text-sm text-slate-300">
          <div className="flex items-center justify-center gap-2">
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md overflow-hidden bg-white p-0.5 shadow-sm shrink-0">
              <img src="/images/medical-logo-stethoscope.jpg" alt="Logo" className="w-full h-full object-contain" />
            </div>
            <span className="font-bold text-white text-xs sm:text-sm">AuraHealth</span>
            <span className="text-slate-400 hidden sm:inline">• Medical Intelligence & Telemedicine</span>
          </div>
          <div className="text-[11px] sm:text-xs text-slate-400 text-center">
            Certified BMDC Guideline Compliant • 256-bit Encrypted Medical Suite
          </div>
        </div>
      </footer>

    </div>
  );
}
