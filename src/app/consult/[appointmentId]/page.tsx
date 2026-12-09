'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import VideoConsultation from '@/components/VideoConsultation';
import { AppointmentData, UserSession } from '@/lib/types';
import { Activity } from 'lucide-react';
import BackButton from '@/components/BackButton';
import { getActiveFamilyProfile } from '@/lib/family-profile';

export default function ConsultationPage() {
  const params = useParams();
  const router = useRouter();
  const appointmentId = params.appointmentId as string;

  const [appointment, setAppointment] = useState<AppointmentData | null>(null);
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    router.prefetch('/dashboard');
    router.prefetch('/prescriptions/create');

    // 0ms instant hydration from sessionStorage cache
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

    async function init() {
      try {
        const [userRes, appRes] = await Promise.all([
          fetch('/api/auth/me'),
          fetch('/api/appointments'),
        ]);
        const [userData, appData] = await Promise.all([userRes.json(), appRes.json()]);

        if (!userData.user) {
          router.push('/auth/login');
          return;
        }
        setCurrentUser(userData.user);
        sessionStorage.setItem('aura_cached_user', JSON.stringify(userData.user));

        if (appData.appointments) {
          const match = appData.appointments.find((a: AppointmentData) => a.id === appointmentId);
          if (match) {
            setAppointment(match);
          }
        }
      } catch (err) {
        console.error('Init consultation error:', err);
      } finally {
        if (!hydrated) setLoading(false);
      }
    }

    init();
  }, [appointmentId, router]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-slate-400">
        <Activity className="w-8 h-8 text-emerald-400 animate-spin" />
        <span className="text-xs">Connecting to secure encrypted medical channel...</span>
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>
      <VideoConsultation appointment={appointment} currentUser={currentUser} />
    </div>
  );
}
