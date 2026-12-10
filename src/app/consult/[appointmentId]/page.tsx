'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import VideoConsultation from '@/components/VideoConsultation';
import { AppointmentData, UserSession } from '@/lib/types';
import { Activity, Calendar, Clock, PauseCircle, ShieldAlert, Stethoscope } from 'lucide-react';
import BackButton from '@/components/BackButton';
import { getActiveFamilyProfile } from '@/lib/family-profile';
import { writeCachedUser } from '@/lib/client-auth-cache';
import {
  getConsultationAccessStatus,
  parseDoctorSchedule,
  SLOT_DURATION_MINUTES,
  WEEK_DAYS,
} from '@/lib/doctor-schedule';

export default function ConsultationPage() {
  const params = useParams();
  const router = useRouter();
  const appointmentId = params.appointmentId as string;

  const [appointment, setAppointment] = useState<AppointmentData | null>(null);
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    router.prefetch('/dashboard');
    router.prefetch('/prescriptions/create');
    router.prefetch('/doctors');

    let hydrated = false;
    try {
      const cachedUser = sessionStorage.getItem('aura_cached_user');
      if (cachedUser) {
        const u: UserSession = JSON.parse(cachedUser);
        setCurrentUser(u);
        const prof = getActiveFamilyProfile();
        const cacheKeys = [
          u.role === 'PATIENT' ? `aura_cached_appointments_${prof?.id || 'SELF'}` : 'aura_cached_appointments',
          'aura_cached_appointments',
        ];
        for (const key of cacheKeys) {
          const rawApps = sessionStorage.getItem(key);
          if (rawApps) {
            const list: AppointmentData[] = JSON.parse(rawApps);
            const match = list.find((a) => a.id === appointmentId);
            if (match) {
              setAppointment(match);
              setLoading(false);
              hydrated = true;
              break;
            }
          }
        }
      }
    } catch {}

    let active = true;
    async function loadSession() {
      try {
        const [userRes, appRes] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch('/api/appointments', { cache: 'no-store' }),
        ]);
        const [userData, appData] = await Promise.all([userRes.json(), appRes.json()]);
        if (!active) return;

        if (!userData.user) {
          router.push('/auth/login');
          return;
        }
        setCurrentUser(userData.user);
        writeCachedUser(userData.user);

        if (appData.appointments) {
          const match = appData.appointments.find((a: AppointmentData) => a.id === appointmentId);
          if (match) {
            setAppointment(match);
          }
        }
      } catch (err) {
        console.error('Init consultation error:', err);
      } finally {
        if (active && !hydrated) setLoading(false);
      }
    }

    loadSession();
    const poll = setInterval(() => {
      void loadSession();
    }, 25_000);

    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [appointmentId, router]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-slate-400">
        <Activity className="w-8 h-8 text-emerald-400 animate-spin" />
        <span className="text-xs">Loading consultation room...</span>
      </div>
    );
  }

  if (!appointment || !currentUser) {
    return (
      <div className="max-w-md mx-auto my-16 p-6 glass-card rounded-2xl text-center">
        <h3 className="text-lg font-bold text-white mb-2">Appointment Not Found</h3>
        <p className="text-xs text-slate-400 mb-4">
          The requested teleconsultation room could not be located.
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const access = getConsultationAccessStatus(
    appointment.appointmentDate,
    appointment.timeSlot,
    appointment.doctor?.timeSlots,
    appointment.status,
    SLOT_DURATION_MINUTES,
    now
  );

  if (!access.canJoin) {
    const doctorSchedule = parseDoctorSchedule(
      appointment.doctor?.timeSlots,
      appointment.doctor?.availableDays
    );
    const activeScheduleDays = WEEK_DAYS.filter((day) => doctorSchedule[day].length > 0);
    const isDoctor = currentUser.role === 'DOCTOR';

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <BackButton label="Dashboard" href="/dashboard" />

        <div
          className={`p-6 sm:p-8 rounded-3xl glass-card border shadow-2xl space-y-5 ${
            access.doctorOnLeave
              ? 'border-rose-500/40 bg-rose-950/20'
              : 'border-cyan-500/30 bg-slate-900/75'
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                access.doctorOnLeave
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                  : access.code === 'EXPIRED' || access.code === 'CANCELLED'
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    : 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
              }`}
            >
              {access.doctorOnLeave ? (
                <PauseCircle className="w-7 h-7" />
              ) : access.code === 'EXPIRED' || access.code === 'CANCELLED' ? (
                <ShieldAlert className="w-7 h-7" />
              ) : (
                <Clock className="w-7 h-7" />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    access.doctorOnLeave
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                      : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                  }`}
                >
                  {access.doctorOnLeave ? 'On Leave' : access.countdownText || 'Scheduled Slot'}
                </span>
                <span className="text-xs text-slate-400">
                  {appointment.appointmentDate} · {appointment.timeSlot}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold text-white">{access.headline}</h1>
              <p className="text-sm text-slate-300 leading-relaxed">{access.message}</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Stethoscope className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {isDoctor
                  ? `Patient: ${appointment.familyMember?.name || appointment.patient?.name || 'Patient'}`
                  : `Doctor: ${appointment.doctor?.user?.name || 'Verified Physician'}`}
              </span>
            </div>
            <div className="flex items-center gap-2 text-cyan-300 font-semibold">
              <Calendar className="w-4 h-4" />
              <span>
                Slot: {appointment.appointmentDate} at {appointment.timeSlot}
              </span>
            </div>
          </div>

          {!access.doctorOnLeave && !isDoctor && activeScheduleDays.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="text-xs font-bold text-slate-400">Doctor Available Slots</div>
              <div className="flex flex-wrap gap-2">
                {activeScheduleDays.slice(0, 5).map((day) => (
                  <div
                    key={day}
                    className="px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/10 text-[11px] text-slate-300"
                  >
                    <strong className="text-white">{day.slice(0, 3)}:</strong> {doctorSchedule[day].join(', ')}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {isDoctor && access.doctorOnLeave && (
              <Link
                href="/doctor/profile"
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all"
              >
                Switch to Available
              </Link>
            )}
            {!isDoctor && (
              <Link
                href="/doctors"
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all"
              >
                {access.doctorOnLeave || access.code === 'EXPIRED' ? 'Book Another Slot' : 'Browse Doctors'}
              </Link>
            )}
            <Link
              href="/followup"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition-all"
            >
              7-Day Follow-up Chat
            </Link>
            <Link
              href="/dashboard"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
      <div>
        <BackButton label="Dashboard" href="/dashboard" />
      </div>
      <VideoConsultation appointment={appointment} currentUser={currentUser} />
    </div>
  );
}
