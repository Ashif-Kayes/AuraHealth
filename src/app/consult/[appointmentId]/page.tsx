'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import VideoConsultation from '@/components/VideoConsultation';
import {
  AppointmentData,
  AppointmentQueueInfo,
  PatientReviewPayload,
  UserSession,
} from '@/lib/types';
import {
  Activity,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  PauseCircle,
  Phone,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Stethoscope,
  TimerReset,
  User as UserIcon,
  Users,
} from 'lucide-react';
import BackButton from '@/components/BackButton';
import { getActiveFamilyProfile } from '@/lib/family-profile';
import { writeCachedUser } from '@/lib/client-auth-cache';
import {
  ConsultationAccessStatus,
  getConsultationAccessStatus,
  parseDoctorSchedule,
  WEEK_DAYS,
} from '@/lib/doctor-schedule';

interface QueueTokenItem {
  id: string;
  patientName: string;
  serialNumber: number;
  isActive: boolean;
  isHeld: boolean;
}

export default function ConsultationPage() {
  const params = useParams();
  const router = useRouter();
  const appointmentId = params.appointmentId as string;

  const [appointment, setAppointment] = useState<AppointmentData | null>(null);
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [serverAccess, setServerAccess] = useState<ConsultationAccessStatus | null>(null);
  const [queueInfo, setQueueInfo] = useState<AppointmentQueueInfo | null>(null);
  const [queueTokens, setQueueTokens] = useState<QueueTokenItem[]>([]);
  const [extendedMinutes, setExtendedMinutes] = useState(0);
  const [patientBrief, setPatientBrief] = useState<PatientReviewPayload | null>(null);
  const [showBrief, setShowBrief] = useState(false);
  const [queueBusy, setQueueBusy] = useState(false);
  const [queueNotice, setQueueNotice] = useState('');
  const [participantRole, setParticipantRole] = useState<'DOCTOR' | 'PATIENT' | 'RELATIVE' | 'SPECIALIST'>('PATIENT');
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const fetchSignalState = useCallback(
    async (withBrief = false, withAppointment = false) => {
      try {
        const qs = new URLSearchParams();
        if (withBrief) qs.set('includeBrief', '1');
        if (withAppointment) qs.set('includeAppointment', '1');
        const queryStr = qs.toString() ? `?${qs.toString()}` : '';
        const res = await fetch(
          `/api/consult/${encodeURIComponent(appointmentId)}/signal${queryStr}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.access) setServerAccess(data.access);
        if (data.queueInfo !== undefined) setQueueInfo(data.queueInfo);
        if (Array.isArray(data.queueTokens)) setQueueTokens(data.queueTokens);
        if (typeof data.extendedMinutes === 'number') setExtendedMinutes(data.extendedMinutes);
        if (data.patientBrief) setPatientBrief(data.patientBrief);
        if (data.participantRole) setParticipantRole(data.participantRole);
        if (data.appointment) setAppointment((prev) => prev || data.appointment);
      } catch {}
    },
    [appointmentId]
  );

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
              if (match.queueInfo) setQueueInfo(match.queueInfo);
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

        let foundApt: AppointmentData | null = null;
        if (appData.appointments) {
          foundApt = appData.appointments.find((a: AppointmentData) => a.id === appointmentId) || null;
        }
        if (!foundApt && Array.isArray(appData.invitedConsults)) {
          const inv = appData.invitedConsults.find(
            (i: { appointmentId: string; appointment?: AppointmentData }) => i.appointmentId === appointmentId
          );
          if (inv?.appointment) foundApt = inv.appointment;
        }
        if (foundApt) {
          setAppointment(foundApt);
          if (foundApt.queueInfo) setQueueInfo(foundApt.queueInfo);
        }
        await fetchSignalState(userData.user.role === 'DOCTOR', !foundApt);
      } catch (err) {
        console.error('Init consultation error:', err);
      } finally {
        if (active && !hydrated) setLoading(false);
      }
    }

    loadSession();
    return () => {
      active = false;
    };
  }, [appointmentId, router, fetchSignalState]);

  // Real-time queue/turn polling: fast 4s for waiting patients, 12s for active room
  useEffect(() => {
    if (!currentUser) return;
    const waitInterval = serverAccess?.code === 'IN_QUEUE_WAIT' ? 4000 : 12000;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchSignalState(false);
      }
    }, waitInterval);
    return () => clearInterval(timer);
  }, [currentUser, serverAccess?.code, fetchSignalState]);

  const handleQueueAction = async (
    action: 'COMPLETE_AND_NEXT' | 'HOLD_AND_NEXT' | 'CALL_TOKEN' | 'EXTEND_SESSION',
    targetAppointmentId?: string
  ) => {
    setQueueBusy(true);
    setQueueNotice('');
    try {
      const res = await fetch(`/api/consult/${encodeURIComponent(appointmentId)}/queue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, targetAppointmentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Queue action failed.');

      if (action === 'EXTEND_SESSION') {
        setExtendedMinutes(Number(data.extendedMinutes || 0));
        setQueueNotice(data.message || 'Session extended (+30m).');
        await fetchSignalState(false);
        return;
      }

      if (data.nextAppointmentId && data.nextAppointmentId !== appointmentId) {
        router.push(`/consult/${data.nextAppointmentId}`);
        return;
      }

      if (action === 'COMPLETE_AND_NEXT' && !data.nextAppointmentId) {
        setQueueNotice('All tokens in this session are completed!');
        setTimeout(() => router.push('/dashboard'), 900);
        return;
      }

      await fetchSignalState(false);
    } catch (err) {
      setQueueNotice(err instanceof Error ? err.message : 'Unable to update queue.');
    } finally {
      setQueueBusy(false);
    }
  };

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

  const isDoctor = currentUser.role === 'DOCTOR';
  const isPrimaryDoctor = participantRole === 'DOCTOR';
  const isGuestUser = participantRole === 'RELATIVE' || participantRole === 'SPECIALIST';
  const access =
    serverAccess ||
    getConsultationAccessStatus(
      appointment.appointmentDate,
      appointment.timeSlot,
      appointment.doctor?.timeSlots,
      appointment.status,
      undefined,
      now,
      queueInfo
        ? {
            isDoctor,
            mySerial: queueInfo.serialNumber,
            nowServingSerial: queueInfo.nowServingSerial,
            patientsAhead: queueInfo.patientsAhead,
            isMyTurn: queueInfo.isMyTurn,
            isHeld: queueInfo.isHeld,
            extendedMinutes,
          }
        : undefined
    );

  if (!access.canJoin) {
    const doctorSchedule = parseDoctorSchedule(
      appointment.doctor?.timeSlots,
      appointment.doctor?.availableDays
    );
    const activeScheduleDays = WEEK_DAYS.filter((day) => doctorSchedule[day].length > 0);
    const isQueueWait = access.code === 'IN_QUEUE_WAIT';

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <BackButton label="Dashboard" href="/dashboard" />

        <div
          className={`p-6 sm:p-8 rounded-3xl glass-card border shadow-2xl space-y-5 ${
            access.doctorOnLeave
              ? 'border-rose-500/40 bg-rose-950/20'
              : isQueueWait
                ? 'border-amber-500/40 bg-slate-900/80'
                : 'border-cyan-500/30 bg-slate-900/75'
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                access.doctorOnLeave
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                  : isQueueWait
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/35 animate-pulse'
                    : access.code === 'EXPIRED' || access.code === 'CANCELLED'
                      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                      : 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
              }`}
            >
              {access.doctorOnLeave ? (
                <PauseCircle className="w-7 h-7" />
              ) : isQueueWait ? (
                <Users className="w-7 h-7" />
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
                      : isQueueWait
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/35'
                        : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                  }`}
                >
                  {access.doctorOnLeave ? 'On Leave' : access.countdownText || 'Scheduled Slot'}
                </span>
                {queueInfo?.serialNumber && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Your Token #{queueInfo.serialNumber}
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold text-white">{access.headline}</h1>
              <p className="text-sm text-slate-300 leading-relaxed">{access.message}</p>
            </div>
          </div>

          {isQueueWait && queueInfo && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-center">
                <p className="text-[11px] font-bold text-emerald-300">Now Serving</p>
                <p className="text-xl font-black text-white">Token #{queueInfo.nowServingSerial || 1}</p>
              </div>
              <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 text-center">
                <p className="text-[11px] font-bold text-cyan-300">Your Token</p>
                <p className="text-xl font-black text-white">#{queueInfo.serialNumber || 1}</p>
              </div>
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-center">
                <p className="text-[11px] font-bold text-amber-300">Ahead of You</p>
                <p className="text-xl font-black text-white">{queueInfo.patientsAhead}</p>
              </div>
            </div>
          )}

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
                {appointment.appointmentDate} · {appointment.timeSlot}
              </span>
            </div>
          </div>

          {!access.doctorOnLeave && !isDoctor && !isQueueWait && activeScheduleDays.length > 0 && (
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
            {!isDoctor && !isQueueWait && (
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton label="Dashboard" href="/dashboard" />
        <div className="flex flex-wrap items-center gap-2">
          {isGuestUser && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-xs font-extrabold text-cyan-300">
              <Users className="w-3.5 h-3.5" />
              <span>
                {participantRole === 'SPECIALIST'
                  ? 'Joined as Senior Specialist Doctor'
                  : 'Joined as Patient Relative'}
              </span>
            </span>
          )}
          {queueInfo?.serialNumber && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-extrabold text-emerald-300">
              <span>Token #{queueInfo.serialNumber} Active</span>
              {extendedMinutes > 0 && <span className="text-cyan-300">(+{extendedMinutes}m)</span>}
            </span>
          )}
        </div>
      </div>

      {/* Doctor Live Queue Controls + In-Call Patient Brief */}
      {isPrimaryDoctor && (
        <div className="p-4 sm:p-5 rounded-3xl glass-card border border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-xs font-extrabold">
                <Users className="w-3.5 h-3.5" />
                <span>Session Queue ({queueTokens.length} active)</span>
              </span>
              {queueTokens.map((tok) => (
                <button
                  key={tok.id}
                  type="button"
                  disabled={queueBusy || tok.id === appointmentId}
                  onClick={() => handleQueueAction('CALL_TOKEN', tok.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    tok.id === appointmentId
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : tok.isHeld
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <span>#{tok.serialNumber} {tok.patientName.split(' ')[0]}</span>
                  {tok.isHeld && <span className="text-[10px]">(Hold)</span>}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBrief((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-cyan-300 border border-white/15 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>{showBrief ? 'Hide Patient Brief' : 'Patient Brief & Prior Rx'}</span>
              </button>
              <button
                type="button"
                disabled={queueBusy}
                onClick={() => handleQueueAction('EXTEND_SESSION')}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15 cursor-pointer disabled:opacity-50"
              >
                <TimerReset className="w-3.5 h-3.5 text-cyan-400" />
                <span>+30m</span>
              </button>
              <button
                type="button"
                disabled={queueBusy || queueTokens.length <= 1}
                onClick={() => handleQueueAction('HOLD_AND_NEXT')}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 cursor-pointer disabled:opacity-40"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Hold & Next</span>
              </button>
              <button
                type="button"
                disabled={queueBusy}
                onClick={() => handleQueueAction('COMPLETE_AND_NEXT')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Complete & Call Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {queueNotice && (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              {queueNotice}
            </div>
          )}

          {/* Collapsible Patient Brief & Prior Prescriptions */}
          {showBrief && patientBrief && (
            <div className="pt-3 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1.5">
                <div className="flex items-center gap-2.5">
                  {patientBrief.avatar ? (
                    <img
                      src={patientBrief.avatar}
                      alt={patientBrief.name}
                      className="w-10 h-10 rounded-xl object-cover border border-cyan-500/30"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-bold">
                      {patientBrief.name.charAt(0)}
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-white">{patientBrief.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {patientBrief.bloodGroup || 'O+'} · {patientBrief.gender || 'Patient'}
                    </p>
                  </div>
                </div>
                {patientBrief.phone && (
                  <p className="text-slate-300 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-emerald-400" />
                    {patientBrief.phone}
                  </p>
                )}
                {patientBrief.nidNumber && (
                  <p className="text-emerald-300 flex items-center gap-1 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    NID: {patientBrief.nidNumber}
                  </p>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
                <p className="font-bold text-cyan-300">Clinical Notes</p>
                <p className="text-slate-300">Allergies: {patientBrief.allergies || 'None listed'}</p>
                <p className="text-slate-300">Chronic: {patientBrief.chronicConditions || 'None'}</p>
                <p className="text-slate-300">Meds: {patientBrief.currentMedications || 'None'}</p>
                <p className="text-slate-400 italic pt-1">
                  &quot;{appointment.problemDescription || 'Online Consultation'}&quot;
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1.5">
                <p className="font-bold text-emerald-300 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  Prior Prescriptions ({patientBrief.priorPrescriptions.length})
                </p>
                {patientBrief.priorPrescriptions.length === 0 ? (
                  <p className="text-slate-400">No prior prescriptions linked.</p>
                ) : (
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {patientBrief.priorPrescriptions.map((rx) => (
                      <div key={rx.id} className="p-2 rounded-lg bg-white/5 text-[11px]">
                        <p className="font-bold text-white">{rx.diagnosis}</p>
                        <p className="text-slate-400">
                          {new Date(rx.createdAt).toLocaleDateString()} · {rx.doctor?.user?.name || 'Doctor'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {participantRole === 'SPECIALIST' && patientBrief && (
        <div className="p-4 sm:p-5 rounded-3xl glass-card border border-cyan-500/25 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-cyan-300 inline-flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4" />
              <span>Specialist Consultation Case Summary</span>
            </span>
            <button
              type="button"
              onClick={() => setShowBrief((v) => !v)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-white border border-white/15 cursor-pointer"
            >
              {showBrief ? 'Hide Case Brief' : 'View Patient Brief'}
            </button>
          </div>
          {showBrief && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
                <p className="font-bold text-white">{patientBrief.name}</p>
                <p className="text-slate-400">
                  {patientBrief.bloodGroup || 'O+'} · {patientBrief.gender || 'Patient'}
                </p>
                <p className="text-slate-300">Allergies: {patientBrief.allergies || 'None listed'}</p>
                <p className="text-slate-300">Chronic: {patientBrief.chronicConditions || 'None'}</p>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
                <p className="font-bold text-cyan-300">Chief Complaint & Prior Rx</p>
                <p className="text-slate-300 italic">
                  &quot;{appointment.problemDescription || 'Online Consultation'}&quot;
                </p>
                <p className="text-slate-400">
                  Meds: {patientBrief.currentMedications || 'None'} · {patientBrief.priorPrescriptions.length} Prior Rx
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      <VideoConsultation
        appointment={appointment}
        currentUser={currentUser}
        participantRole={participantRole}
      />
    </div>
  );
}
