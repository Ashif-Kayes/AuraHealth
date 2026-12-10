'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  Video,
  FileText,
  Calendar,
  ArrowRight,
  ShieldCheck,
  Clock,
  PlusCircle,
  Stethoscope,
  Activity,
  Users,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';
import VitalTracker from '@/components/VitalTracker';
import MedicalVault from '@/components/MedicalVault';
import { ActiveFamilyProfile, AppointmentData, UserSession } from '@/lib/types';
import { writeCachedUser } from '@/lib/client-auth-cache';
import { getConsultationAccessStatus, SLOT_DURATION_MINUTES } from '@/lib/doctor-schedule';

// Lazy-load 3D Three.js BodyMap so Dashboard renders instantaneously right after Sign In
const BodyMap = dynamic(() => import('@/components/BodyMap'), {
  ssr: false,
  loading: () => (
    <div className="glass-card rounded-3xl p-6 border border-white/10 animate-pulse space-y-3">
      <div className="h-5 w-52 rounded-lg bg-white/10" />
      <div className="h-56 rounded-2xl bg-white/5" />
    </div>
  ),
});
import BackButton from '@/components/BackButton';
import {
  appendFamilyQueryParam,
  FAMILY_PROFILE_CHANGE_EVENT,
  getActiveFamilyProfile,
} from '@/lib/family-profile';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [activeProfile, setActiveProfile] = useState<ActiveFamilyProfile | null>(null);
  const [appointments, setAppointments] = useState<AppointmentData[]>([]);
  const [upcomingAppointment, setUpcomingAppointment] = useState<AppointmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDiagnosticTools, setShowDiagnosticTools] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const pickUpcomingAppointment = (apps: AppointmentData[], currentNow = new Date()): AppointmentData | null => {
    const confirmed = apps.filter((a) => a.status === 'CONFIRMED');
    if (confirmed.length === 0) return null;
    const live = confirmed.find(
      (a) => getConsultationAccessStatus(a.appointmentDate, a.timeSlot, a.doctor?.timeSlots, a.status, SLOT_DURATION_MINUTES, currentNow).code === 'LIVE_WINDOW'
    );
    if (live) return live;
    const early = confirmed.find(
      (a) => getConsultationAccessStatus(a.appointmentDate, a.timeSlot, a.doctor?.timeSlots, a.status, SLOT_DURATION_MINUTES, currentNow).code === 'TOO_EARLY'
    );
    return early || confirmed[0];
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const loadAppointments = async (role: string, profileId?: string | null) => {
    try {
      const url =
        role === 'PATIENT' ? appendFamilyQueryParam('/api/appointments', profileId) : '/api/appointments';
      const appRes = await fetch(url);
      const appData = await appRes.json();
      if (appData.appointments) {
        setAppointments(appData.appointments);
        try {
          if (role === 'PATIENT') {
            const cacheKey = `aura_cached_appointments_${profileId || 'SELF'}`;
            sessionStorage.setItem(cacheKey, JSON.stringify(appData.appointments));
          } else {
            sessionStorage.setItem('aura_cached_appointments', JSON.stringify(appData.appointments));
          }
        } catch {}
        const active = pickUpcomingAppointment(appData.appointments, new Date());
        setUpcomingAppointment(active);
        // Prefetch active consultation routes so video room opens instantaneously
        appData.appointments.slice(0, 5).forEach((apt: AppointmentData) => {
          router.prefetch(`/consult/${apt.id}`);
        });
      }
    } catch (err) {
      console.error('Failed to load appointments:', err);
    }
  };

  useEffect(() => {
    router.prefetch('/emergency');
    router.prefetch('/followup');
    router.prefetch('/prescriptions');
    router.prefetch('/prescriptions/create');
    router.prefetch('/doctor/profile');
    router.prefetch('/family');
    router.prefetch('/doctors');

    const prof = getActiveFamilyProfile();
    setActiveProfile(prof);

    // 0ms instant hydrate from cache
    const cachedUser = sessionStorage.getItem('aura_cached_user');
    let parsedRole = 'PATIENT';
    if (cachedUser) {
      try {
        const u = JSON.parse(cachedUser);
        parsedRole = u.role || 'PATIENT';
        setUser(u);
        setLoading(false);
      } catch (e) {}
    }

    const appCacheKey =
      parsedRole === 'PATIENT'
        ? `aura_cached_appointments_${prof?.id || 'SELF'}`
        : 'aura_cached_appointments';
    const cachedApps = sessionStorage.getItem(appCacheKey);
    if (cachedApps) {
      try {
        const apps = JSON.parse(cachedApps);
        setAppointments(apps);
        setUpcomingAppointment(pickUpcomingAppointment(apps, new Date()));
      } catch (e) {}
    }

    async function init() {
      try {
        const currentProf = getActiveFamilyProfile();
        // Run auth verification and appointments fetch in parallel when user is cached from Sign In
        const [userRes] = await Promise.all([
          fetch('/api/auth/me'),
          cachedUser ? loadAppointments(parsedRole, currentProf?.id || null) : Promise.resolve(),
        ]);
        const userData = await userRes.json();
        if (!userData.user) {
          sessionStorage.removeItem('aura_cached_user');
          router.replace('/auth/login');
          return;
        }
        setUser(userData.user);
        writeCachedUser(userData.user);

        if (!cachedUser || userData.user.role !== parsedRole) {
          await loadAppointments(userData.user.role, currentProf?.id || null);
        }
      } catch (err) {
        console.error('Failed to initialize dashboard:', err);
      } finally {
        setLoading(false);
      }
    }

    init();

    const handleProfileChange = () => {
      const nextProf = getActiveFamilyProfile();
      setActiveProfile(nextProf);
      const cachedU = sessionStorage.getItem('aura_cached_user');
      if (cachedU) {
        try {
          const u = JSON.parse(cachedU);
          if (u.role === 'PATIENT') {
            loadAppointments('PATIENT', nextProf?.id || null);
          }
        } catch {}
      }
    };
    window.addEventListener(FAMILY_PROFILE_CHANGE_EVENT, handleProfileChange);
    return () => window.removeEventListener(FAMILY_PROFILE_CHANGE_EVENT, handleProfileChange);
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Activity className="w-8 h-8 text-emerald-400 animate-spin" />
        <p className="text-xs text-slate-400">Loading your health suite...</p>
      </div>
    );
  }

  // ----------------------------------------------------
  // ADMIN VIEW
  // ----------------------------------------------------
  if (user?.role === 'ADMIN') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <BackButton label="Back to Home" href="/" />
        </div>
        <div className="p-8 rounded-3xl glass-card border border-amber-500/30 bg-slate-900/80 text-center max-w-2xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            Administrative Access
          </span>
          <h2 className="text-2xl font-bold text-white mt-3 mb-2">Welcome to Admin Governance</h2>
          <p className="text-xs text-slate-300 mb-6">
            You are signed in with system administrator privileges. Access BMDC doctor profile verifications, clinic analytics, and audit logs.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/admin"
              prefetch={true}
              className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-xs bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 hover:brightness-110 shadow-lg shadow-amber-500/20 transition-all active:scale-95 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Open Admin Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/prescriptions"
              prefetch={true}
              className="flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-xs bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-all active:scale-95 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>Review Prescriptions</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // DOCTOR VIEW
  // ----------------------------------------------------
  if (user?.role === 'DOCTOR') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <BackButton label="Back" />
        </div>
        {/* Doctor Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">
                Physician Practice Portal
              </span>
              <span className="px-2 py-0.5 text-[10px] rounded-full bg-cyan-500/20 text-cyan-400 font-bold border border-cyan-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                BMDC Verified
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Welcome, Dr. {user.name}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {user.doctorProfile?.specialization || 'Consultant Physician'} • {user.doctorProfile?.hospital || 'General Hospital'} • Reg: {user.doctorProfile?.bmdcRegNum || 'BMDC-PENDING'}
            </p>
          </div>

          {/* Quick Doctor Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/doctor/profile"
              prefetch={true}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-all active:scale-95 cursor-pointer"
            >
              <Clock className="w-4 h-4 text-cyan-400" />
              <span>Profile & Availability</span>
            </Link>
            <Link
              href="/prescriptions/create"
              prefetch={true}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all active:scale-95 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Write E-Prescription</span>
            </Link>

            <Link
              href="/prescriptions"
              prefetch={true}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-all active:scale-95 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>Prescription Vault</span>
            </Link>
          </div>
        </div>

        {/* Doctor's Upcoming Telemedicine Consultations */}
        <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/40 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-emerald-400" />
                <span>Patient Teleconsultations & Appointments</span>
              </h2>
              <p className="text-xs text-slate-400">
                Patients who have booked video consultation slots with your clinic.
              </p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">
              {appointments.length} Total
            </span>
          </div>

          {appointments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {appointments.map((apt) => {
                const access = getConsultationAccessStatus(
                  apt.appointmentDate,
                  apt.timeSlot,
                  apt.doctor?.timeSlots ?? user.doctorProfile?.timeSlots,
                  apt.status,
                  SLOT_DURATION_MINUTES,
                  now
                );
                return (
                <div
                  key={apt.id}
                  className="p-5 rounded-2xl glass-card border border-white/10 hover:border-emerald-500/30 transition-all bg-white/[0.02] flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-sm">
                          {(apt.familyMember?.name || apt.patient?.name) ? (apt.familyMember?.name || apt.patient?.name || 'P').charAt(0) : 'P'}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-white">
                            {apt.familyMember ? `${apt.familyMember.name} (${apt.familyMember.relationship})` : (apt.patient?.name || 'Patient')}
                          </h4>
                          <span className="text-[11px] text-slate-400">
                            {apt.familyMember ? `Booked by ${apt.patient?.name || 'Guardian'}` : apt.patient?.email}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          {apt.status}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            access.canJoin
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : access.doctorOnLeave
                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {access.canJoin
                            ? `Live (${access.countdownText})`
                            : access.doctorOnLeave
                              ? 'On Leave'
                              : access.countdownText || access.headline}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-300 space-y-1 bg-white/5 p-3 rounded-xl mt-2">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Date: {apt.appointmentDate}</span>
                        <span className="text-slate-500">•</span>
                        <Clock className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Time: {apt.timeSlot}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 italic mt-1">
                        &quot;{apt.problemDescription || 'General Medical Consultation'}&quot;
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <Link
                      href={`/consult/${apt.id}`}
                      prefetch={true}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer ${
                        access.canJoin
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          : access.doctorOnLeave
                            ? 'bg-rose-500/15 text-rose-200 border border-rose-500/30 hover:bg-rose-500/25'
                            : 'bg-white/10 text-slate-200 border border-white/10 hover:bg-white/15'
                      }`}
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>
                        {access.canJoin
                          ? 'Start Video Call'
                          : access.doctorOnLeave
                            ? 'Paused (On Leave)'
                            : `Slot: ${apt.timeSlot}`}
                      </span>
                    </Link>

                    <Link
                      href="/followup"
                      prefetch={true}
                      className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 transition-all active:scale-95 cursor-pointer"
                      title="৭ দিনের ফ্রি ফলো-আপ চ্যাট"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>ফলো-আপ</span>
                    </Link>

                    <Link
                      href={`/prescriptions/create?patientId=${apt.patientId}&appointmentId=${apt.id}`}
                      prefetch={true}
                      className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition-all active:scale-95 cursor-pointer"
                      title="Write Rx"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Write Rx</span>
                    </Link>
                  </div>
                </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center rounded-2xl bg-white/[0.01] border border-dashed border-white/10">
              <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs text-slate-400">No appointments booked yet.</p>
            </div>
          )}
        </div>

        {/* Diagnostic Tools Toggle for Doctor's Reference */}
        <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/40">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-teal-400" />
                <span>Clinical Diagnostic References (Anatomical Map & Vitals)</span>
              </h3>
              <p className="text-xs text-slate-400">
                Explore the anatomical triage map and vital monitoring suite.
              </p>
            </div>
            <button
              onClick={() => setShowDiagnosticTools(!showDiagnosticTools)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all"
            >
              {showDiagnosticTools ? 'Hide Diagnostic Tools' : 'Show Diagnostic Tools'}
            </button>
          </div>

          {showDiagnosticTools && (
            <div className="space-y-6 pt-4 border-t border-white/10">
              <BodyMap />
              <VitalTracker />
            </div>
          )}
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // PATIENT VIEW (Default)
  // ----------------------------------------------------
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Clean Patient Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {activeProfile
                ? `${activeProfile.name} (${activeProfile.relationship})`
                : `${user?.name || 'Patient'}`}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] rounded-full bg-emerald-500/15 text-emerald-300 font-bold border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Active
            </span>
          </div>
          <p className="text-xs text-slate-400">
            {activeProfile ? `${activeProfile.relationship} Profile` : user?.email || 'Health Dashboard'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/doctors"
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all active:scale-95 cursor-pointer"
          >
            <Stethoscope className="w-4 h-4" />
            <span>Find Doctors</span>
          </Link>
          <Link
            href="/family"
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-cyan-300 border border-white/10 transition-all active:scale-95 cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>{activeProfile ? 'Switch Profile' : 'Family Hub'}</span>
          </Link>
        </div>
      </div>

      {/* Compact Emergency SOS Card */}
      <div className="relative overflow-hidden p-5 rounded-3xl bg-gradient-to-r from-red-950/75 via-rose-950/45 to-slate-900/90 border border-red-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-red-600 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-red-600/30">
            <AlertTriangle className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">Emergency SOS Broadcast</h2>
            <p className="text-xs text-slate-300">১-ট্যাপে লাইভ লোকেশনসহ পরিবারের কাছে জরুরি এলার্ট পাঠান</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/emergency"
            prefetch={true}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 text-white shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer"
          >
            <span>🚨 SOS চালু করুন</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href="tel:999"
            className="inline-flex items-center justify-center px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-white border border-white/15 transition-all"
          >
            📞 999
          </a>
        </div>
      </div>

      {/* Real-Time Teleconsultation Banner */}
      {upcomingAppointment && (() => {
        const access = getConsultationAccessStatus(
          upcomingAppointment.appointmentDate,
          upcomingAppointment.timeSlot,
          upcomingAppointment.doctor?.timeSlots,
          upcomingAppointment.status,
          SLOT_DURATION_MINUTES,
          now
        );
        return (
          <div
            className={`p-5 rounded-2xl border shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              access.doctorOnLeave
                ? 'bg-gradient-to-r from-rose-950/60 via-slate-900/90 to-amber-950/40 border-rose-500/40'
                : 'bg-gradient-to-r from-emerald-950/60 via-slate-900/90 to-cyan-950/60 border-emerald-500/40'
            }`}
          >
            <div className="flex items-center gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  access.doctorOnLeave
                    ? 'bg-rose-500/20 text-rose-400'
                    : access.canJoin
                      ? 'bg-emerald-500/20 text-emerald-400 animate-pulse'
                      : 'bg-cyan-500/15 text-cyan-400'
                }`}
              >
                <Video className="w-6 h-6" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                      access.doctorOnLeave
                        ? 'bg-rose-500 text-white'
                        : access.canJoin
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    }`}
                  >
                    {access.doctorOnLeave
                      ? 'Doctor On Leave'
                      : access.canJoin
                        ? `Live Now (${access.countdownText})`
                        : access.countdownText || access.headline}
                  </span>
                  {upcomingAppointment.familyMember && (
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-white/10 text-cyan-200">
                      {upcomingAppointment.familyMember.name}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-white">
                  {upcomingAppointment.doctor?.user?.name || 'Doctor'} ({upcomingAppointment.doctor?.specialization || 'Specialist'})
                </h3>
                <p className="text-xs text-slate-300">
                  {access.doctorOnLeave
                    ? access.message
                    : !access.canJoin
                      ? `${upcomingAppointment.appointmentDate} · ${upcomingAppointment.timeSlot} — ${access.headline}`
                      : `Slot active: ${upcomingAppointment.appointmentDate} · ${upcomingAppointment.timeSlot}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/followup"
                prefetch={true}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs bg-white/10 hover:bg-white/15 text-teal-300 border border-white/10 transition-all cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Follow-up</span>
              </Link>

              {access.doctorOnLeave ? (
                <Link
                  href="/doctors"
                  prefetch={true}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-rose-500 text-white hover:bg-rose-400 transition-all cursor-pointer"
                >
                  <span>Find Another Doctor</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  href={`/consult/${upcomingAppointment.id}`}
                  prefetch={true}
                  className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer ${
                    access.canJoin
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/30'
                      : 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/30 hover:bg-cyan-500/30'
                  }`}
                >
                  <Video className="w-4 h-4" />
                  <span>{access.canJoin ? 'Join Video Call' : `Join at ${upcomingAppointment.timeSlot}`}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        );
      })()}

      {/* Section 1: Dynamic Vital Tracker & Recharts Analytics */}
      <VitalTracker />

      {/* Section 2: Interactive SVG Body Map */}
      <BodyMap />

      {/* Section 3: Medical Vault & Digital Timeline */}
      <MedicalVault />
    </div>
  );
}
