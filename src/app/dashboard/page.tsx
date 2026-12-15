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
  CheckCircle2,
  CreditCard,
  Eye,
  User as UserIcon,
  X,
  BellRing,
  XCircle,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import VitalTracker from '@/components/VitalTracker';
import MedicalVault from '@/components/MedicalVault';
import { ActiveFamilyProfile, AppointmentData, PrescriptionMedicine, UserSession } from '@/lib/types';
import { writeCachedUser } from '@/lib/client-auth-cache';
import { currentClinicDate, getConsultationAccessStatus } from '@/lib/doctor-schedule';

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
  const [reviewingApt, setReviewingApt] = useState<AppointmentData | null>(null);
  const [reviewActionLoading, setReviewActionLoading] = useState(false);
  const [reviewActionError, setReviewActionError] = useState('');
  const [patientAptFilter, setPatientAptFilter] = useState<'ALL' | 'PENDING' | 'CONFIRMED'>('ALL');
  const [cancellingAptId, setCancellingAptId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState('');
  const [removingDocAptId, setRemovingDocAptId] = useState<string | null>(null);
  const [reschedulingDocAptId, setReschedulingDocAptId] = useState<string | null>(null);
  const [rescheduleNotice, setRescheduleNotice] = useState('');
  const [clearingCancelled, setClearingCancelled] = useState(false);
  const [invitedConsults, setInvitedConsults] = useState<
    Array<{
      appointmentId: string;
      roleTag: 'RELATIVE' | 'SPECIALIST';
      invitedByName: string;
      specialtyLabel: string;
      appointment: AppointmentData;
    }>
  >([]);

  const pickUpcomingAppointment = (apps: AppointmentData[], currentNow = new Date()): AppointmentData | null => {
    const activeList = apps.filter((a) => a.status === 'CONFIRMED' || a.status === 'PENDING');
    if (activeList.length === 0) return null;
    const confirmed = activeList.filter((a) => a.status === 'CONFIRMED');
    const live = confirmed.find(
      (a) => getConsultationAccessStatus(a.appointmentDate, a.timeSlot, a.doctor?.timeSlots, a.status, undefined, currentNow).code === 'LIVE_WINDOW'
    );
    if (live) return live;
    const early = confirmed.find(
      (a) => getConsultationAccessStatus(a.appointmentDate, a.timeSlot, a.doctor?.timeSlots, a.status, undefined, currentNow).code === 'TOO_EARLY'
    );
    if (early) return early;
    const pending = activeList.find((a) => a.status === 'PENDING');
    return pending || confirmed[0] || activeList[0];
  };

  const handleReviewDecision = async (appointmentId: string, action: 'CONFIRM' | 'DECLINE') => {
    setReviewActionLoading(true);
    setReviewActionError('');
    const previous = appointments;
    const nextStatus = action === 'CONFIRM' ? ('CONFIRMED' as const) : ('CANCELLED' as const);
    setAppointments((curr) =>
      curr.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: nextStatus,
              timeSlot: action === 'DECLINE' ? `${a.timeSlot} (Declined-${a.id.slice(0, 4)})` : a.timeSlot,
            }
          : a
      )
    );
    try {
      const res = await fetch('/api/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appointmentId, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      setReviewingApt(null);
      loadAppointments('DOCTOR', null);
    } catch (err) {
      setAppointments(previous);
      setReviewActionError(err instanceof Error ? err.message : 'Unable to update request.');
    } finally {
      setReviewActionLoading(false);
    }
  };

  const handlePatientCancel = async (appointmentId: string) => {
    setCancellingAptId(appointmentId);
    setCancelError('');
    const previous = appointments;
    const updatedList = appointments.map((a) =>
      a.id === appointmentId
        ? {
            ...a,
            status: 'CANCELLED' as const,
            timeSlot: `${a.timeSlot} (Cancelled-${a.id.slice(0, 4)})`,
          }
        : a
    );
    setAppointments(updatedList);
    setUpcomingAppointment(pickUpcomingAppointment(updatedList, new Date()));
    try {
      sessionStorage.setItem(`aura_cached_appointments_${activeProfile?.id || 'SELF'}`, JSON.stringify(updatedList));
    } catch {}
    window.dispatchEvent(new Event('aura_appointments_updated'));

    try {
      const res = await fetch('/api/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appointmentId, action: 'CANCEL' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not cancel booking.');
      loadAppointments('PATIENT', activeProfile?.id || null);
    } catch (err) {
      setAppointments(previous);
      setUpcomingAppointment(pickUpcomingAppointment(previous, new Date()));
      setCancelError(err instanceof Error ? err.message : 'Could not cancel booking.');
      window.dispatchEvent(new Event('aura_appointments_updated'));
    } finally {
      setCancellingAptId(null);
    }
  };

  const handleDoctorRemove = async (appointmentId: string) => {
    setRemovingDocAptId(appointmentId);
    const previous = appointments;
    const nextList = appointments.filter((a) => a.id !== appointmentId);
    setAppointments(nextList);
    if (reviewingApt?.id === appointmentId) setReviewingApt(null);
    try {
      sessionStorage.setItem('aura_cached_appointments', JSON.stringify(nextList));
    } catch {}

    try {
      const res = await fetch(`/api/appointments?id=${encodeURIComponent(appointmentId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not remove appointment.');
      }
      loadAppointments('DOCTOR', null);
    } catch (err) {
      setAppointments(previous);
      setReviewActionError(err instanceof Error ? err.message : 'Unable to remove appointment.');
    } finally {
      setRemovingDocAptId(null);
    }
  };

  const handleDoctorReschedule = async (appointmentId: string) => {
    setReschedulingDocAptId(appointmentId);
    setReviewActionError('');
    setRescheduleNotice('');
    try {
      const res = await fetch('/api/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appointmentId, action: 'RESCHEDULE' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not reschedule patient token.');
      setRescheduleNotice(data.message || 'Patient moved to last token; remaining patients shifted forward.');
      await loadAppointments('DOCTOR', null);
      setTimeout(() => setRescheduleNotice(''), 4500);
    } catch (err) {
      setReviewActionError(err instanceof Error ? err.message : 'Unable to reschedule appointment.');
    } finally {
      setReschedulingDocAptId(null);
    }
  };

  const handleDoctorClearCancelled = async () => {
    setClearingCancelled(true);
    const previous = appointments;
    const nextList = appointments.filter((a) => a.status !== 'CANCELLED');
    setAppointments(nextList);
    try {
      sessionStorage.setItem('aura_cached_appointments', JSON.stringify(nextList));
    } catch {}

    try {
      const res = await fetch('/api/appointments?clearCancelled=1', { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not clear cancelled items.');
      }
      loadAppointments('DOCTOR', null);
    } catch (err) {
      setAppointments(previous);
      setReviewActionError(err instanceof Error ? err.message : 'Unable to clear cancelled items.');
    } finally {
      setClearingCancelled(false);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const openDoctorReviewModal = async (apt: AppointmentData) => {
    setReviewActionError('');
    setReviewingApt(apt);
    if (!apt.patientReview) {
      try {
        const res = await fetch(`/api/appointments?reviewId=${encodeURIComponent(apt.id)}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (res.ok && data.patientReview) {
          setReviewingApt((curr) =>
            curr && curr.id === apt.id
              ? { ...curr, patientReview: data.patientReview, submittedDocs: data.submittedDocs || [] }
              : curr
          );
        }
      } catch {}
    }
  };

  // Auto-sync Doctor appointments cleanly so Patient cancellations & new requests appear live
  useEffect(() => {
    if (user?.role !== 'DOCTOR') return;
    const sync = () => {
      if (document.visibilityState === 'visible') {
        loadAppointments('DOCTOR', null);
      }
    };
    const interval = setInterval(sync, 8000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  // Light Patient sync when waiting in a live queue or watching for relative call invites
  useEffect(() => {
    if (user?.role !== 'PATIENT') return;
    const hasActiveQueue = appointments.some(
      (a) => a.status === 'CONFIRMED' || a.status === 'PENDING'
    );
    const intervalMs = hasActiveQueue || invitedConsults.length > 0 ? 4000 : 8000;
    const syncPatient = () => {
      if (document.visibilityState === 'visible') {
        loadAppointments('PATIENT', activeProfile?.id || null);
      }
    };
    const interval = setInterval(syncPatient, intervalMs);
    window.addEventListener('focus', syncPatient);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncPatient);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role, appointments.length, invitedConsults.length, activeProfile?.id]);

  const loadAppointments = async (role: string, profileId?: string | null) => {
    try {
      const url =
        role === 'PATIENT' ? appendFamilyQueryParam('/api/appointments', profileId) : '/api/appointments';
      const appRes = await fetch(url);
      const appData = await appRes.json();
      if (Array.isArray(appData.invitedConsults)) {
        setInvitedConsults(appData.invitedConsults);
        appData.invitedConsults.slice(0, 3).forEach((inv: { appointmentId: string }) => {
          router.prefetch(`/consult/${inv.appointmentId}`);
        });
      }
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
    router.prefetch('/profile');
    router.prefetch('/family');
    router.prefetch('/doctors');
    router.prefetch('/routine');
    router.prefetch('/diagnostics');
    router.prefetch('/pharmacy');
    router.prefetch('/hospitals');
    router.prefetch('/admin');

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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Dr. {user.name}
              </h1>
              <span className="px-2 py-0.5 text-[10px] rounded-full bg-cyan-500/20 text-cyan-400 font-bold border border-cyan-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Verified
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {user.doctorProfile?.specialization || 'Physician'} · {user.doctorProfile?.hospital || 'Hospital'}
            </p>
          </div>

          {/* Quick Doctor Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/doctor/profile"
              prefetch={true}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-all cursor-pointer"
            >
              <Clock className="w-4 h-4 text-cyan-400" />
              <span>Profile</span>
            </Link>
            <Link
              href="/prescriptions/create"
              prefetch={true}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Write Rx</span>
            </Link>

            <Link
              href="/prescriptions"
              prefetch={true}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-all cursor-pointer"
            >
              <FileText className="w-4 h-4 text-cyan-400" />
              <span>Prescriptions</span>
            </Link>
          </div>
        </div>

        {/* Incoming Specialist Consult Invites for Doctor */}
        {invitedConsults.length > 0 && (
          <div className="p-5 sm:p-6 rounded-3xl glass-card border border-cyan-500/35 bg-gradient-to-r from-cyan-950/60 to-emerald-950/40 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-cyan-300">
              <Stethoscope className="w-4 h-4" />
              <span>Senior Specialist Call Invites ({invitedConsults.length})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {invitedConsults.map((inv) => (
                <div
                  key={inv.appointmentId}
                  className="p-4 rounded-2xl bg-slate-900/75 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-bold">
                      Invited by {inv.invitedByName}
                    </span>
                    <p className="text-sm font-bold text-white truncate">
                      Patient: {inv.appointment.patient?.name || 'Patient'}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {inv.appointment.appointmentDate} · {inv.appointment.timeSlot} · {inv.specialtyLabel}
                    </p>
                  </div>
                  <Link
                    href={`/consult/${inv.appointmentId}`}
                    prefetch={true}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Join Call</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Doctor Appointments */}
        <div className="p-5 sm:p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/40 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Video className="w-5 h-5 text-emerald-400" />
              <span>Appointments & Requests</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {appointments.some((a) => a.status === 'PENDING') && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                  {appointments.filter((a) => a.status === 'PENDING').length} Pending Review
                </span>
              )}
              {appointments.some((a) => a.status === 'CANCELLED') && (
                <button
                  type="button"
                  disabled={clearingCancelled}
                  onClick={handleDoctorClearCancelled}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 light:text-rose-700 light:bg-rose-100 font-bold border border-rose-500/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{clearingCancelled ? 'Clearing...' : 'Clear Cancelled'}</span>
                </button>
              )}
              <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">
                {appointments.length} Total
              </span>
            </div>
          </div>

          {rescheduleNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{rescheduleNotice}</span>
            </div>
          )}

          {reviewActionError && !reviewingApt && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{reviewActionError}</span>
            </div>
          )}

          {appointments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {appointments.map((apt) => {
                const access = getConsultationAccessStatus(
                  apt.appointmentDate,
                  apt.timeSlot,
                  apt.doctor?.timeSlots ?? user.doctorProfile?.timeSlots,
                  apt.status,
                  undefined,
                  now,
                  {
                    isDoctor: true,
                    mySerial: apt.queueInfo?.serialNumber ?? null,
                    nowServingSerial: apt.queueInfo?.nowServingSerial ?? null,
                    patientsAhead: apt.queueInfo?.patientsAhead ?? 0,
                    isMyTurn: apt.queueInfo?.isMyTurn ?? true,
                    isHeld: apt.queueInfo?.isHeld ?? false,
                    extendedMinutes: apt.queueInfo?.extendedMinutes ?? 0,
                  }
                );
                const submittedCount = apt.submittedDocs?.length || 0;
                const priorRxCount = apt.patientReview?.priorPrescriptions?.length || 0;
                return (
                <div
                  key={apt.id}
                  className={`p-5 rounded-2xl glass-card border transition-all bg-white/[0.02] flex flex-col justify-between gap-4 ${
                    apt.status === 'PENDING'
                      ? 'border-amber-500/40'
                      : 'border-white/10 hover:border-emerald-500/30'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5">
                        {apt.patient?.avatar ? (
                          <img
                            src={apt.patient.avatar}
                            alt={apt.patient.name}
                            className="w-9 h-9 rounded-xl object-cover border border-cyan-500/30 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-sm shrink-0">
                            {(apt.familyMember?.name || apt.patient?.name) ? (apt.familyMember?.name || apt.patient?.name || 'P').charAt(0) : 'P'}
                          </div>
                        )}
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
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            apt.status === 'PENDING'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : apt.status === 'CANCELLED'
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          }`}
                        >
                          {apt.status === 'CANCELLED'
                            ? apt.timeSlot.includes('(Cancelled-')
                              ? 'Cancelled by Patient'
                              : 'Declined'
                            : apt.queueInfo?.serialNumber
                              ? `${apt.status} · Token #${apt.queueInfo.serialNumber}`
                              : apt.status}
                        </span>
                        {apt.queueInfo?.isMyTurn && apt.status === 'CONFIRMED' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500 text-slate-950">
                            Active Turn
                          </span>
                        )}
                        {apt.queueInfo?.isHeld && apt.status === 'CONFIRMED' && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            On Hold
                          </span>
                        )}
                        {apt.status !== 'PENDING' && apt.status !== 'CANCELLED' && (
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
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-slate-300 space-y-1.5 bg-white/5 p-3 rounded-xl mt-2">
                      <div className="flex items-center gap-1.5 text-slate-300 flex-wrap">
                        <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{apt.appointmentDate}</span>
                        <span className="text-slate-500">•</span>
                        <Clock className="w-3.5 h-3.5 text-cyan-400" />
                        <span>{apt.timeSlot}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 italic">
                        &quot;{apt.problemDescription || 'General Medical Consultation'}&quot;
                      </p>
                      {(submittedCount > 0 || priorRxCount > 0 || apt.patientReview?.nidNumber) && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {apt.patientReview?.nidNumber && (
                            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[10px] font-semibold">
                              NID Verified
                            </span>
                          )}
                          {(submittedCount > 0 || priorRxCount > 0) && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                              {submittedCount > 0 ? `${submittedCount} Attached Rx/Docs` : `${priorRxCount} Prior Rx`}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-white/5 flex-wrap">
                    {apt.status === 'PENDING' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewActionError('');
                          setReviewingApt(apt);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-xs bg-amber-500 text-slate-950 hover:bg-amber-400 transition-all cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Review Patient & Confirm</span>
                      </button>
                    ) : apt.status === 'CANCELLED' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewActionError('');
                          setReviewingApt(apt);
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-semibold text-xs bg-white/5 text-slate-400 border border-white/10 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Details</span>
                      </button>
                    ) : (
                      <>
                        <Link
                          href={`/consult/${apt.id}`}
                          prefetch={true}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer ${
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

                        <button
                          type="button"
                          onClick={() => void openDoctorReviewModal(apt)}
                          className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all cursor-pointer"
                          title="Patient Profile & Prior Rx"
                        >
                          <UserIcon className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Profile</span>
                        </button>

                        <Link
                          href="/followup"
                          prefetch={true}
                          className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 transition-all active:scale-95 cursor-pointer"
                          title="Follow-up Chat"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </Link>

                        <Link
                          href={`/prescriptions/create?patientId=${apt.patientId}&appointmentId=${apt.id}`}
                          prefetch={true}
                          className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition-all active:scale-95 cursor-pointer"
                          title="Write Rx"
                        >
                          <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Rx</span>
                        </Link>
                      </>
                    )}

                    {(apt.status === 'CONFIRMED' || apt.status === 'PENDING') && (
                      <button
                        type="button"
                        disabled={reschedulingDocAptId === apt.id}
                        onClick={() => handleDoctorReschedule(apt.id)}
                        title="Move patient token to last in queue & shift next patients ahead"
                        className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-bold bg-amber-500/15 light:bg-amber-100 hover:bg-amber-500/25 light:hover:bg-amber-200 text-amber-300 light:text-amber-800 border border-amber-500/30 light:border-amber-300 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{reschedulingDocAptId === apt.id ? 'Moving...' : 'Reschedule'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={removingDocAptId === apt.id}
                      onClick={() => handleDoctorRemove(apt.id)}
                      title="Remove appointment card"
                      className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-bold bg-rose-500/15 light:bg-rose-100 hover:bg-rose-500/25 light:hover:bg-rose-200 text-rose-300 light:text-rose-700 border border-rose-500/30 light:border-rose-300 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{removingDocAptId === apt.id ? 'Removing...' : 'Remove'}</span>
                    </button>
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

        {/* Patient Request Review Modal for Doctors */}
        {reviewingApt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
            <div className="w-full max-w-2xl rounded-3xl glass-card border border-white/15 bg-slate-900 shadow-2xl p-6 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <h3 className="text-lg font-extrabold text-white">Patient Request & Medical Profile</h3>
                  <p className="text-xs text-slate-400">
                    {reviewingApt.appointmentDate} · {reviewingApt.timeSlot}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewingApt(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {reviewActionError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                  {reviewActionError}
                </div>
              )}

              {/* Patient Identity Summary */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center gap-4">
                <img
                  src={
                    reviewingApt.patientReview?.avatar ||
                    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200'
                  }
                  alt={reviewingApt.patientReview?.name || 'Patient'}
                  className="w-16 h-16 rounded-2xl object-cover border border-emerald-500/30 bg-slate-900 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-extrabold text-white">
                      {reviewingApt.familyMember
                        ? `${reviewingApt.familyMember.name} (${reviewingApt.familyMember.relationship})`
                        : reviewingApt.patientReview?.name || reviewingApt.patient?.name}
                    </h4>
                    {reviewingApt.patientReview?.bloodGroup && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        {reviewingApt.patientReview.bloodGroup}
                      </span>
                    )}
                    {reviewingApt.patientReview?.nidNumber && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                        NID: {reviewingApt.patientReview.nidNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    {reviewingApt.patientReview?.email}{' '}
                    {reviewingApt.patientReview?.phone ? `· ${reviewingApt.patientReview.phone}` : ''}
                  </p>
                  <p className="text-xs text-slate-300">
                    {reviewingApt.patientReview?.gender || 'Gender N/A'}{' '}
                    {reviewingApt.patientReview?.dateOfBirth ? `· DOB: ${reviewingApt.patientReview.dateOfBirth}` : ''}{' '}
                    {reviewingApt.patientReview?.address ? `· ${reviewingApt.patientReview.address}` : ''}
                  </p>
                </div>
              </div>

              {/* Reason & Clinical Profile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                  <span className="font-bold text-cyan-400 block mb-0.5">Reason / Symptoms</span>
                  <p className="text-slate-200">{reviewingApt.problemDescription || 'General Consultation'}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <span className="font-bold text-rose-300 block mb-0.5">Allergies</span>
                  <p className="text-slate-300">{reviewingApt.patientReview?.allergies || 'None recorded'}</p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <span className="font-bold text-amber-300 block mb-0.5">Chronic Conditions</span>
                  <p className="text-slate-300">{reviewingApt.patientReview?.chronicConditions || 'None recorded'}</p>
                </div>
                <div className="sm:col-span-2 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <span className="font-bold text-emerald-300 block mb-0.5">Current Medicines & Notes</span>
                  <p className="text-slate-300">
                    {reviewingApt.patientReview?.currentMedications || 'None recorded'}
                    {reviewingApt.patientReview?.emergencyNotes ? ` — ${reviewingApt.patientReview.emergencyNotes}` : ''}
                  </p>
                </div>
              </div>

              {/* Patient NID Document */}
              {reviewingApt.patientReview?.nidDocUrl && (
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-cyan-400" />
                    <span>Patient NID Document</span>
                  </div>
                  {reviewingApt.patientReview.nidFileType === 'application/pdf' ||
                  reviewingApt.patientReview.nidDocUrl.startsWith('data:application/pdf') ? (
                    <a
                      href={reviewingApt.patientReview.nidDocUrl}
                      download="Patient_NID.pdf"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 text-xs font-semibold"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Download NID PDF</span>
                    </a>
                  ) : (
                    <img
                      src={reviewingApt.patientReview.nidDocUrl}
                      alt="Patient NID"
                      className="max-h-40 rounded-xl border border-white/10 object-contain bg-white/95 p-1"
                    />
                  )}
                </div>
              )}

              {/* Prior Prescriptions & Submitted Attachments */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Prior Prescriptions & Submitted Reports
                </div>

                {reviewingApt.patientReview?.priorPrescriptions &&
                reviewingApt.patientReview.priorPrescriptions.length > 0 ? (
                  <div className="space-y-2">
                    {reviewingApt.patientReview.priorPrescriptions.map((rx) => {
                      let meds: PrescriptionMedicine[] = [];
                      try {
                        meds = JSON.parse(rx.medicines);
                      } catch {}
                      return (
                        <div key={rx.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-white">{rx.diagnosis}</strong>
                            <span className="text-[11px] text-slate-400">
                              {rx.doctor?.user?.name || 'Doctor'} · {new Date(rx.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          {meds.length > 0 && (
                            <p className="text-[11px] text-emerald-300">
                              {meds.map((m) => `${m.name} (${m.dosage})`).join(', ')}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {reviewingApt.submittedDocs &&
                reviewingApt.submittedDocs.some((d) => d.category === 'APPOINTMENT_ATTACHMENT') ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {reviewingApt.submittedDocs
                      .filter((d) => d.category === 'APPOINTMENT_ATTACHMENT')
                      .map((doc) => (
                        <div key={doc.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                          <div className="text-xs font-semibold text-white truncate">{doc.title}</div>
                          {doc.fileType === 'application/pdf' || doc.fileUrl.startsWith('data:application/pdf') ? (
                            <a
                              href={doc.fileUrl}
                              download={doc.title || 'Attachment.pdf'}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-semibold"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Download PDF</span>
                            </a>
                          ) : (
                            <img
                              src={doc.fileUrl}
                              alt={doc.title}
                              className="max-h-36 rounded-lg border border-white/10 object-contain bg-white/95 p-1"
                            />
                          )}
                        </div>
                      ))}
                  </div>
                ) : !reviewingApt.patientReview?.priorPrescriptions?.length ? (
                  <p className="text-xs text-slate-500 italic">No prior prescriptions or documents submitted.</p>
                ) : null}
              </div>

              {/* Action Footer */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setReviewingApt(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  Close
                </button>
                {reviewingApt.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      disabled={reviewActionLoading}
                      onClick={() => void handleReviewDecision(reviewingApt.id, 'DECLINE')}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 cursor-pointer disabled:opacity-50"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={reviewActionLoading}
                      onClick={() => void handleReviewDecision(reviewingApt.id, 'CONFIRM')}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{reviewActionLoading ? 'Confirming...' : 'Confirm Request'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Diagnostic Tools Toggle for Doctor's Reference */}
        <div className="p-5 sm:p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/40">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-teal-400" />
              <span>Diagnostic Tools</span>
            </h3>
            <button
              onClick={() => setShowDiagnosticTools(!showDiagnosticTools)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all cursor-pointer"
            >
              {showDiagnosticTools ? 'Hide' : 'Show'}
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
            href="/profile?tab=requests"
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-amber-300 border border-white/10 transition-all active:scale-95 cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            <span>Requests ({appointments.filter((a) => a.status === 'PENDING' || a.status === 'CONFIRMED').length})</span>
          </Link>
          <Link
            href="/profile"
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-emerald-300 border border-white/10 transition-all active:scale-95 cursor-pointer"
          >
            <UserIcon className="w-4 h-4" />
            <span>My Profile</span>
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
      <div className="relative overflow-hidden p-5 rounded-3xl bg-slate-950 bg-gradient-to-r from-red-950/85 via-rose-950/60 to-slate-900/95 light:bg-rose-50 light:bg-none border border-red-500/40 light:border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-red-600 to-rose-500 text-white keep-white flex items-center justify-center shrink-0 shadow-lg shadow-red-600/30">
            <AlertTriangle className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white light:text-slate-900">Emergency SOS Broadcast</h2>
            <p className="text-xs text-slate-300 light:text-slate-600">১-ট্যাপে লাইভ লোকেশনসহ পরিবারের কাছে জরুরি এলার্ট পাঠান</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/emergency"
            prefetch={true}
            className="keep-white inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 text-white shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer"
          >
            <span>🚨 SOS চালু করুন</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href="tel:999"
            className="inline-flex items-center justify-center px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/10 light:bg-white hover:bg-white/15 light:hover:bg-rose-100 text-white light:text-rose-700 border border-white/15 light:border-rose-200 transition-all"
          >
            📞 999
          </a>
        </div>
      </div>

      {/* Incoming Family / Relative Video Call Invites */}
      {invitedConsults.length > 0 && (
        <div className="p-5 sm:p-6 rounded-3xl glass-card border border-cyan-500/35 bg-gradient-to-r from-cyan-950/60 to-emerald-950/40 space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-cyan-300">
            <Users className="w-4 h-4" />
            <span>Live Relative Video Call Invites ({invitedConsults.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {invitedConsults.map((inv) => (
              <div
                key={inv.appointmentId}
                className="p-4 rounded-2xl bg-slate-900/75 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                    {inv.invitedByName} invited you as Relative
                  </span>
                  <p className="text-sm font-bold text-white truncate">
                    Dr. {inv.appointment.doctor?.user?.name?.replace(/^Dr\.\s*/i, '') || 'Doctor'} (
                    {inv.appointment.doctor?.specialization || 'Specialist'})
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {inv.appointment.appointmentDate} · {inv.appointment.timeSlot}
                  </p>
                </div>
                <Link
                  href={`/consult/${inv.appointmentId}`}
                  prefetch={true}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Join Call as Relative</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Doctor Requests & Teleconsultations (Pending & Confirmed) */}
      {(() => {
        const patientDoctorRequests = appointments.filter(
          (a) => a.status === 'CONFIRMED' || a.status === 'PENDING'
        );
        const pendingList = patientDoctorRequests.filter((a) => a.status === 'PENDING');
        const confirmedList = patientDoctorRequests.filter((a) => a.status === 'CONFIRMED');
        const visibleList =
          patientAptFilter === 'PENDING'
            ? pendingList
            : patientAptFilter === 'CONFIRMED'
              ? confirmedList
              : patientDoctorRequests;

        if (patientDoctorRequests.length === 0) return null;

        return (
          <div className="p-5 sm:p-6 rounded-3xl glass-card border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-white">
                    My Doctor Consultations & Requests
                  </h2>
                  <p className="text-xs text-slate-400">
                    একাধিক ডাক্তারের পেন্ডিং ও কনফার্মড রিকোয়েস্ট এখানে একসাথে দেখুন
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(['ALL', 'CONFIRMED', 'PENDING'] as const).map((tabKey) => {
                  const count =
                    tabKey === 'ALL'
                      ? patientDoctorRequests.length
                      : tabKey === 'CONFIRMED'
                        ? confirmedList.length
                        : pendingList.length;
                  const active = patientAptFilter === tabKey;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => setPatientAptFilter(tabKey)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        active
                          ? tabKey === 'PENDING'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {tabKey === 'ALL' ? `All (${count})` : tabKey === 'CONFIRMED' ? `Confirmed (${count})` : `Pending (${count})`}
                    </button>
                  );
                })}

                <Link
                  href="/doctors"
                  prefetch={true}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 transition-all"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add Doctor</span>
                </Link>
              </div>
            </div>

            {cancelError && (
              <div className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">
                {cancelError}
              </div>
            )}

            {visibleList.length === 0 ? (
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-slate-400 text-center">
                No {patientAptFilter.toLowerCase()} doctor requests found.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {visibleList.map((apt) => {
                  const access = getConsultationAccessStatus(
                    apt.appointmentDate,
                    apt.timeSlot,
                    apt.doctor?.timeSlots,
                    apt.status,
                    undefined,
                    now,
                    apt.queueInfo
                      ? {
                          isDoctor: false,
                          mySerial: apt.queueInfo.serialNumber,
                          nowServingSerial: apt.queueInfo.nowServingSerial,
                          patientsAhead: apt.queueInfo.patientsAhead,
                          isMyTurn: apt.queueInfo.isMyTurn,
                          isHeld: apt.queueInfo.isHeld,
                          extendedMinutes: apt.queueInfo.extendedMinutes,
                        }
                      : undefined
                  );
                  const isPending = apt.status === 'PENDING';
                  const isDeclined = apt.status === 'CANCELLED';
                  return (
                    <div
                      key={apt.id}
                      className={`p-4 sm:p-5 rounded-2xl border shadow-sm flex flex-col justify-between gap-4 ${
                        isDeclined
                          ? 'bg-rose-950/35 light:bg-rose-50 border-rose-500/30 light:border-rose-200'
                          : isPending
                            ? 'bg-amber-950/35 light:bg-amber-50 border-amber-500/35 light:border-amber-200'
                            : access.doctorOnLeave
                              ? 'bg-slate-950 bg-gradient-to-r from-rose-950/75 to-slate-900/95 light:bg-rose-50 light:bg-none border-rose-500/40 light:border-rose-200'
                              : 'bg-slate-950 bg-gradient-to-r from-emerald-950/75 to-cyan-950/70 light:bg-emerald-50 light:bg-none border-emerald-500/40 light:border-emerald-200'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                            isDeclined
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : isPending
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                : access.doctorOnLeave
                                  ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                                  : access.canJoin
                                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 animate-pulse'
                                    : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
                          }`}
                        >
                          {isDeclined ? (
                            <XCircle className="w-5 h-5" />
                          ) : isPending ? (
                            <Clock className="w-5 h-5" />
                          ) : (
                            <Video className="w-5 h-5" />
                          )}
                        </div>

                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                                isDeclined
                                  ? 'bg-rose-600 text-white keep-white'
                                  : access.doctorOnLeave
                                    ? 'bg-rose-600 text-white keep-white'
                                    : access.code === 'PENDING_APPROVAL'
                                      ? 'bg-amber-500 text-slate-950'
                                      : access.code === 'IN_QUEUE_WAIT'
                                        ? 'bg-amber-500/20 light:bg-amber-100 text-amber-300 light:text-amber-800 border border-amber-500/35 light:border-amber-300'
                                        : access.canJoin
                                          ? 'bg-emerald-500 text-slate-950'
                                          : 'bg-emerald-500/20 light:bg-emerald-100 text-emerald-300 light:text-emerald-800 border border-emerald-500/30 light:border-emerald-300'
                              }`}
                            >
                              {isDeclined
                                ? apt.timeSlot.includes('(Cancelled-')
                                  ? 'Cancelled'
                                  : 'Declined'
                                : access.doctorOnLeave
                                  ? 'Doctor On Leave'
                                  : access.code === 'PENDING_APPROVAL'
                                    ? 'Pending Confirmation'
                                    : access.code === 'IN_QUEUE_WAIT'
                                      ? `Queue · Serving #${apt.queueInfo?.nowServingSerial || 1} (${apt.queueInfo?.patientsAhead || 1} ahead)`
                                      : access.canJoin
                                        ? `Your Turn! Live (${access.countdownText})`
                                        : `Confirmed · ${access.countdownText || access.headline}`}
                            </span>
                            {apt.queueInfo?.serialNumber && (
                              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-cyan-500/20 light:bg-cyan-100 text-cyan-200 light:text-cyan-800 border border-cyan-500/30 light:border-cyan-300">
                                Token #{apt.queueInfo.serialNumber}
                              </span>
                            )}
                            {apt.familyMember && (
                              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-white/10 light:bg-slate-200 text-cyan-200 light:text-cyan-800">
                                {apt.familyMember.name}
                              </span>
                            )}
                          </div>

                          <h3 className="text-sm sm:text-base font-bold text-white light:text-slate-900 truncate">
                            {apt.doctor?.user?.name || 'Doctor'} ({apt.doctor?.specialization || 'Specialist'})
                          </h3>
                          <p className="text-xs text-slate-300 light:text-slate-600">
                            {isDeclined
                              ? `${apt.appointmentDate} · ${apt.timeSlot.replace(/\s*\((Declined|Cancelled)-[^)]+\)/, '')} — ${
                                  apt.timeSlot.includes('(Cancelled-') ? 'Cancelled by you' : 'Request declined'
                                }`
                              : access.doctorOnLeave
                                ? access.message
                                : `${apt.appointmentDate} · ${apt.timeSlot} · ${apt.doctor?.hospital || 'Online Consultation'}`}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10 light:border-slate-200">
                        {!isDeclined && (
                          <button
                            type="button"
                            disabled={cancellingAptId === apt.id}
                            onClick={() => handlePatientCancel(apt.id)}
                            className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl font-bold text-xs bg-rose-500/15 light:bg-rose-100 hover:bg-rose-500/25 light:hover:bg-rose-200 text-rose-300 light:text-rose-700 border border-rose-500/35 light:border-rose-300 transition-all cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{cancellingAptId === apt.id ? 'Cancelling...' : 'Cancel'}</span>
                          </button>
                        )}
                        <Link
                          href="/followup"
                          prefetch={true}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs bg-white/10 light:bg-white hover:bg-white/15 light:hover:bg-slate-100 text-teal-300 light:text-teal-700 border border-white/15 light:border-slate-200 transition-all cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Follow-up</span>
                        </Link>

                        {isDeclined || access.doctorOnLeave ? (
                          <Link
                            href="/doctors"
                            prefetch={true}
                            className="keep-white flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs bg-rose-600 text-white hover:bg-rose-500 transition-all cursor-pointer"
                          >
                            <span>Book Another</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        ) : (
                          <Link
                            href={`/consult/${apt.id}`}
                            prefetch={true}
                            className={`flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer ${
                              access.canJoin
                                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/30'
                                : isPending
                                  ? 'bg-amber-500/20 light:bg-amber-100 text-amber-200 light:text-amber-800 border border-amber-500/30 light:border-amber-300 hover:bg-amber-500/30 light:hover:bg-amber-200'
                                  : 'bg-cyan-500/20 light:bg-cyan-100 text-cyan-200 light:text-cyan-800 border border-cyan-500/30 light:border-cyan-300 hover:bg-cyan-500/30 light:hover:bg-cyan-200'
                            }`}
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>
                              {isPending
                                ? 'Pending Status'
                                : access.code === 'IN_QUEUE_WAIT'
                                  ? 'Open Waiting Room'
                                  : access.canJoin
                                    ? 'Join Video Call'
                                    : `Join at ${apt.queueInfo?.baseSlot || apt.timeSlot}`}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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
