'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileSignature,
  Globe,
  KeyRound,
  Lock,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Trash2,
  Upload,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { emptyWeeklySchedule, WEEK_DAYS, WeekDay, WeeklySchedule } from '@/lib/doctor-schedule';
import BackButton from '@/components/BackButton';
import { formatCurrencyBDT } from '@/lib/utils';

type ProfileTab = 'profile' | 'schedule' | 'analytics' | 'privacy' | 'security';

const DEPARTMENT_OPTIONS = [
  'Cardiology',
  'Medicine',
  'Dermatology',
  'Neurology',
  'Pediatrics',
  'Orthopedics',
  'Gynecology',
  'ENT',
  'Psychiatry',
  'General Surgery',
  'Ophthalmology',
];

const MORNING_PRESET = ['09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM'];
const EVENING_PRESET = ['05:00 PM', '06:00 PM', '07:00 PM', '08:00 PM'];

interface DoctorAnalytics {
  totalAppointments: number;
  confirmedAppointments: number;
  completedAppointments: number;
  paidAppointments: number;
  totalRevenueBDT: number;
  totalPrescriptions: number;
}

function timeLabel(value: string) {
  const [hourText, minute] = value.split(':');
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function timeInputValue(label: string) {
  const match = label.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return '';
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hour += 12;
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export default function DoctorProfileSettingsPage() {
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Verified Read-only metadata
  const [bmdcRegNum, setBmdcRegNum] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('PENDING');
  const [rating, setRating] = useState(5);
  const [totalReviews, setTotalReviews] = useState(0);
  const [analytics, setAnalytics] = useState<DoctorAnalytics>({
    totalAppointments: 0,
    confirmedAppointments: 0,
    completedAppointments: 0,
    paidAppointments: 0,
    totalRevenueBDT: 0,
    totalPrescriptions: 0,
  });

  // Public Clinical Fields
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [degrees, setDegrees] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [department, setDepartment] = useState('Medicine');
  const [experienceYears, setExperienceYears] = useState('0');
  const [hospital, setHospital] = useState('');
  const [bio, setBio] = useState('');
  const [fee, setFee] = useState('800');
  const [isOnLeave, setIsOnLeave] = useState(false);

  // Schedule
  const [schedule, setSchedule] = useState<WeeklySchedule>(emptyWeeklySchedule());
  const [draftTimes, setDraftTimes] = useState<Record<string, string>>({});

  // Private & Confidential Fields
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const hydrateFromProfile = (p: Record<string, unknown>) => {
    setName(String(p.name || ''));
    setEmail(String(p.email || ''));
    setPhone(String(p.phone || ''));
    setAvatar(String(p.avatar || ''));
    setBmdcRegNum(String(p.bmdcRegNum || ''));
    setVerificationStatus(String(p.verificationStatus || 'PENDING'));
    setRating(Number(p.rating ?? 5));
    setTotalReviews(Number(p.totalReviews ?? 0));
    setDegrees(String(p.degrees || ''));
    setSpecialization(String(p.specialization || ''));
    setDepartment(String(p.department || 'Medicine'));
    setExperienceYears(String(p.experienceYears ?? 0));
    setHospital(String(p.hospital || ''));
    setBio(String(p.bio || ''));
    setFee(String(p.consultationFee ?? 800));
    setIsOnLeave(Boolean(p.isOnLeave));
    if (p.schedule) setSchedule(p.schedule as WeeklySchedule);
    setSignatureUrl(String(p.signatureUrl || ''));
    if (p.analytics) setAnalytics(p.analytics as DoctorAnalytics);
  };

  useEffect(() => {
    fetch('/api/doctors/profile', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to load profile settings.');
        hydrateFromProfile(data.profile);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const addTime = (day: WeekDay) => {
    const value = draftTimes[day];
    if (!value) return;
    const label = timeLabel(value);
    setSchedule((prev) => ({
      ...prev,
      [day]: prev[day].includes(label)
        ? prev[day]
        : [...prev[day], label].sort((a, b) => timeInputValue(a).localeCompare(timeInputValue(b))),
    }));
    setDraftTimes((prev) => ({ ...prev, [day]: '' }));
  };

  const applyPresetToDay = (day: WeekDay, preset: string[]) => {
    setSchedule((prev) => ({
      ...prev,
      [day]: Array.from(new Set([...prev[day], ...preset])).sort((a, b) =>
        timeInputValue(a).localeCompare(timeInputValue(b))
      ),
    }));
  };

  const copyDaySlotsToTargets = (sourceDay: WeekDay, targetDays: readonly WeekDay[]) => {
    setSchedule((prev) => {
      const next = { ...prev };
      const sourceSlots = [...prev[sourceDay]];
      for (const day of targetDays) {
        next[day] = sourceSlots;
      }
      return next;
    });
    setSuccess(`Copied ${sourceDay} schedule to ${targetDays.length} days. Click Save Changes to apply.`);
    setError('');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readImageAsDataUrl(file);
      setAvatar(url);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readImageAsDataUrl(file);
      setSignatureUrl(url);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load signature image.');
    } finally {
      e.target.value = '';
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          avatar: avatar.trim(),
          phone: phone.trim(),
          degrees: degrees.trim(),
          specialization: specialization.trim(),
          department: department.trim(),
          experienceYears: Number(experienceYears),
          hospital: hospital.trim(),
          bio: bio.trim(),
          consultationFee: Number(fee),
          isOnLeave,
          schedule,
          signatureUrl: signatureUrl || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save settings.');
      hydrateFromProfile(data.profile);

      // Update header session cache so Name & Avatar reflect immediately across tabs
      try {
        const cached = sessionStorage.getItem('aura_cached_user');
        if (cached) {
          const parsed = JSON.parse(cached);
          sessionStorage.setItem(
            'aura_cached_user',
            JSON.stringify({
              ...parsed,
              name: data.profile.name,
              avatar: data.profile.avatar || undefined,
              phone: data.profile.phone || undefined,
            })
          );
          window.dispatchEvent(new Event('aura_auth_change'));
        }
      } catch {
        // Ignore storage errors
      }

      setSuccess('Profile details saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLeave = async () => {
    const nextLeave = !isOnLeave;
    setIsOnLeave(nextLeave);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isOnLeave: nextLeave }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update availability.');
      hydrateFromProfile(data.profile);
      setSuccess(
        nextLeave
          ? 'Booking status set to On Leave. Patient bookings are paused while keeping your slots.'
          : 'You are now Available for patient bookings.'
      );
    } catch (err) {
      setIsOnLeave(!nextLeave);
      setError(err instanceof Error ? err.message : 'Could not update availability.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not change password.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Account password updated securely and logged in audit history.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Could not change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const navOptions: Array<{ id: ProfileTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profile', label: 'Profile Details', icon: Stethoscope },
    { id: 'schedule', label: 'Weekly Schedule', icon: CalendarClock },
    { id: 'analytics', label: 'Practice Analytics', icon: BarChart3 },
    { id: 'privacy', label: 'Confidential & Signature', icon: FileSignature },
    { id: 'security', label: 'Password & Security', icon: KeyRound },
  ];

  return (
    <div className="min-h-screen pt-6 pb-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <BackButton label="Back to Dashboard" href="/dashboard" />
        {!loading && (
          <button
            type="button"
            onClick={handleToggleLeave}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isOnLeave
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-200 hover:bg-rose-500/25'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            {isOnLeave ? <PauseCircle className="w-4 h-4 text-rose-400" /> : <PlayCircle className="w-4 h-4 text-emerald-400" />}
            <span>{isOnLeave ? 'On Leave (Paused)' : 'Available for Booking'}</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="glass-card rounded-2xl p-8 border border-white/10 text-sm text-slate-400">
          Loading doctor profile...
        </div>
      ) : (
        <>
          {/* Front Doctor Overview Card (Always in Front) */}
          <section className="glass-card rounded-2xl p-5 sm:p-6 border border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={avatar || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200'}
                  alt={name || 'Doctor Profile'}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-500/40 bg-slate-900 shrink-0"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                      {name || 'Doctor Profile'}
                    </h1>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        verificationStatus === 'VERIFIED'
                          ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {verificationStatus} • {bmdcRegNum || 'BMDC'}
                    </span>
                  </div>
                  <p className="text-sm text-emerald-300 font-semibold">
                    {specialization} {degrees ? `• ${degrees}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      {hospital}
                    </span>
                    <span>{experienceYears}+ Years Experience</span>
                    <span className="text-white font-semibold">{formatCurrencyBDT(Number(fee) || 0)} Fee</span>
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {rating.toFixed(1)} ({totalReviews})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Horizontal Text Option Bar */}
          <nav
            aria-label="Doctor profile sections"
            className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-2xl bg-white/[0.04] border border-white/10"
          >
            {navOptions.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setError('');
                    setSuccess('');
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Global Status Feedback */}
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* OPTION 1 (DEFAULT IN FRONT): PROFILE DETAILS */}
          {activeTab === 'profile' && (
            <form onSubmit={saveSettings} className="glass-card rounded-2xl p-6 border border-white/10 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
                    <Stethoscope className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Profile Details</h2>
                    <p className="text-xs text-slate-400">Displayed to patients on Doctor Finder and booking cards.</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <Globe className="w-3 h-3" />
                  Public Directory
                </span>
              </div>

              {/* Photo Upload (No Limit) */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <img
                  src={avatar || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200'}
                  alt={name || 'Doctor Avatar'}
                  className="w-20 h-20 rounded-2xl object-cover border border-emerald-500/30 shrink-0 bg-slate-900"
                />
                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Photo</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                    </label>
                    {avatar && (
                      <button
                        type="button"
                        onClick={() => setAvatar('')}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/15 text-slate-300 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        Reset Photo
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={avatar}
                    onChange={(e) => setAvatar(e.target.value)}
                    placeholder="Or paste photo URL (https://...)"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950/70 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    <UserIcon className="w-3.5 h-3.5 inline mr-1 text-emerald-400" />
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Dr. Sabina Yasmin"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    <Award className="w-3.5 h-3.5 inline mr-1 text-emerald-400" />
                    Degrees & Qualifications
                  </label>
                  <input
                    type="text"
                    required
                    value={degrees}
                    onChange={(e) => setDegrees(e.target.value)}
                    placeholder="MBBS, FCPS (Cardiology)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Department</label>
                  <select
                    value={DEPARTMENT_OPTIONS.includes(department) ? department : 'Other'}
                    onChange={(e) => {
                      if (e.target.value !== 'Other') setDepartment(e.target.value);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    {DEPARTMENT_OPTIONS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                    {!DEPARTMENT_OPTIONS.includes(department) && <option value="Other">{department}</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Specialization Title</label>
                  <input
                    type="text"
                    required
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="Clinical & Interventional Cardiologist"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    <Building2 className="w-3.5 h-3.5 inline mr-1 text-emerald-400" />
                    Primary Hospital / Chamber
                  </label>
                  <input
                    type="text"
                    required
                    value={hospital}
                    onChange={(e) => setHospital(e.target.value)}
                    placeholder="National Heart Foundation, Dhaka"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">Experience (Years)</label>
                    <input
                      type="number"
                      min="0"
                      max="75"
                      required
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      <Wallet className="w-3.5 h-3.5 inline mr-1 text-emerald-400" />
                      Fee (BDT)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="1000000"
                      step="50"
                      required
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Clinical Biography (Visible to Patients)
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe your areas of clinical expertise, language fluency, and consultation approach..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <div className="text-[11px] text-slate-500 text-right mt-1">{bio.length}/1000</div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-sm hover:brightness-110 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Profile Details'}</span>
                </button>
              </div>
            </form>
          )}

          {/* OPTION 2: WEEKLY SCHEDULE */}
          {activeTab === 'schedule' && (
            <form onSubmit={saveSettings} className="glass-card rounded-2xl p-6 border border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400">
                    <CalendarClock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Smart Weekly Schedule</h2>
                    <p className="text-xs text-slate-400">
                      {isOnLeave
                        ? 'Bookings are currently paused (On Leave). Your saved slots stay preserved.'
                        : 'Patients can book any open time below.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyDaySlotsToTargets('Monday', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'])
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Copy Mon to Weekdays</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyDaySlotsToTargets('Monday', WEEK_DAYS)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copy Mon to All Days</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {WEEK_DAYS.map((day) => (
                  <div key={day} className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white min-w-[92px]">{day}</span>
                        <button
                          type="button"
                          onClick={() => applyPresetToDay(day, MORNING_PRESET)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-semibold text-cyan-300 border border-cyan-500/20 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          + Morning
                        </button>
                        <button
                          type="button"
                          onClick={() => applyPresetToDay(day, EVENING_PRESET)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-[11px] font-semibold text-emerald-300 border border-emerald-500/20 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          + Evening
                        </button>
                        {schedule[day].length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSchedule((prev) => ({ ...prev, [day]: [] }))}
                            className="px-2 py-1 rounded-md text-[11px] font-semibold text-rose-300/80 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                          >
                            Clear Day
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          aria-label={`Add time for ${day}`}
                          value={draftTimes[day] || ''}
                          onChange={(e) => setDraftTimes((prev) => ({ ...prev, [day]: e.target.value }))}
                          className="px-3 py-1.5 rounded-lg bg-slate-950/90 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={() => addTime(day)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Time
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {schedule[day].length === 0 ? (
                        <span className="text-xs text-slate-500">No consultation times on {day}.</span>
                      ) : (
                        schedule[day].map((slot) => (
                          <span
                            key={slot}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-200"
                          >
                            <Clock className="w-3 h-3" />
                            <span>{slot}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${slot} on ${day}`}
                              onClick={() =>
                                setSchedule((prev) => ({
                                  ...prev,
                                  [day]: prev[day].filter((item) => item !== slot),
                                }))
                              }
                              className="text-emerald-200/70 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-sm hover:brightness-110 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving Schedule...' : 'Save Weekly Schedule'}</span>
                </button>
              </div>
            </form>
          )}

          {/* OPTION 3: PRIVATE ANALYTICS */}
          {activeTab === 'analytics' && (
            <section className="glass-card rounded-2xl p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Lock className="w-4 h-4" />
                  <span>Private Practice Analytics (Only Visible to You)</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>
                    {rating.toFixed(1)} Rating ({totalReviews} reviews)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">Total Appointments</div>
                  <div className="text-2xl font-black text-white mt-1">{analytics.totalAppointments}</div>
                  <div className="text-xs text-cyan-400 mt-1">{analytics.confirmedAppointments} active confirmed</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">Completed Consults</div>
                  <div className="text-2xl font-black text-white mt-1">{analytics.completedAppointments}</div>
                  <div className="text-xs text-emerald-400 mt-1">{analytics.paidAppointments} paid visits</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">Total Paid Revenue</div>
                  <div className="text-2xl font-black text-emerald-300 mt-1">
                    {formatCurrencyBDT(analytics.totalRevenueBDT)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">Private billing total</div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">E-Prescriptions Issued</div>
                  <div className="text-2xl font-black text-white mt-1">{analytics.totalPrescriptions}</div>
                  <div className="text-xs text-slate-400 mt-1">Signed clinical records</div>
                </div>
              </div>
            </section>
          )}

          {/* OPTION 4: CONFIDENTIAL DETAILS & DIGITAL SIGNATURE */}
          {activeTab === 'privacy' && (
            <form onSubmit={saveSettings} className="glass-card rounded-2xl p-6 border border-white/10 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Confidential Details & Digital Signature</h2>
                    <p className="text-xs text-slate-400">
                      Protected on the server — NEVER shown in patient doctor search or public APIs.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <Lock className="w-3 h-3" />
                  Confidential Vault
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Account Login Email (Private & Locked)
                  </label>
                  <input
                    type="email"
                    disabled
                    value={email}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/40 border border-white/10 text-sm text-slate-400 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    <Phone className="w-3.5 h-3.5 inline mr-1 text-amber-400" />
                    Personal Phone (Private Admin Contact Only)
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+88017..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Digital Signature (No Size Limit) */}
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <FileSignature className="w-4 h-4 text-emerald-400" />
                      <span>Official Digital Signature (E-Prescription PDFs Only)</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Stored securely in your private vault and stamped exclusively at the bottom of prescriptions you issue.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{signatureUrl ? 'Replace Signature' : 'Upload Signature'}</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleSignatureUpload} />
                    </label>
                    {signatureUrl && (
                      <button
                        type="button"
                        onClick={() => setSignatureUrl('')}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {signatureUrl ? (
                  <div className="rounded-lg bg-white p-3 inline-block border border-slate-300">
                    <img src={signatureUrl} alt="Digital Signature Preview" className="h-14 max-w-[220px] object-contain" />
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 italic">
                    No signature image uploaded yet. Prescriptions currently use your verified digital BMDC footer text.
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-sm hover:brightness-110 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Confidential & Signature'}</span>
                </button>
              </div>
            </form>
          )}

          {/* OPTION 5: PASSWORD & SECURITY */}
          {activeTab === 'security' && (
            <form onSubmit={handlePasswordChange} className="glass-card rounded-2xl p-6 border border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Account Security & Password</h2>
                    <p className="text-xs text-slate-400">
                      Bcrypt hashed password update with full security audit logging.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  <span>{showPasswords ? 'Hide' : 'Show'}</span>
                </button>
              </div>

              {passwordError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}
              {passwordSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Current Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">New Password (min 6 chars)</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Confirm New Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 transition-all disabled:opacity-60 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-rose-400" />
                  <span>{savingPassword ? 'Updating Password...' : 'Change Account Password'}</span>
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
