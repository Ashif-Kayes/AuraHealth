'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileSignature,
  FileText,
  KeyRound,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  emptyWeeklySchedule,
  formatSlotDurationLabel,
  formatSlotTimeRange,
  WEEK_DAYS,
  WeekDay,
  WeeklySchedule,
} from '@/lib/doctor-schedule';
import BackButton from '@/components/BackButton';
import { formatCurrencyBDT } from '@/lib/utils';
import { readCachedUser, writeCachedUser } from '@/lib/client-auth-cache';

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

const SLOT_DURATION_OPTIONS = [
  { value: 30, label: '30 Minutes' },
  { value: 60, label: '1 Hour' },
  { value: 90, label: '1.5 Hours' },
  { value: 120, label: '2 Hours' },
  { value: 180, label: '3 Hours' },
  { value: 240, label: '4 Hours' },
  { value: 300, label: '5 Hours' },
  { value: 360, label: '6 Hours' },
  { value: 480, label: '8 Hours' },
  { value: 600, label: '10 Hours' },
  { value: 720, label: '12 Hours' },
];
const FALLBACK_DOCTOR_AVATAR = 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200';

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
  return `${String(hour % 12 || 12).padStart(2, '0')}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function timeInputValue(label: string) {
  const match = label.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return '';
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hour += 12;
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

function readImageAsDataUrl(file: File, allowPdf = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const looksLikeImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|svg|heic|heif|avif)$/i.test(file.name);
    const looksLikePdf = allowPdf && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
    if (!looksLikeImage && !looksLikePdf) {
      reject(new Error(allowPdf ? 'Please choose a valid image or PDF file.' : 'Please choose a valid image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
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
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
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
  const [quickPickerDay, setQuickPickerDay] = useState<WeekDay | null>(null);
  const [manualHour, setManualHour] = useState('11');
  const [manualMinute, setManualMinute] = useState('00');
  const [manualPeriod, setManualPeriod] = useState<'AM' | 'PM'>('AM');
  const timeInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [bookingMode, setBookingMode] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [maxPerSlot, setMaxPerSlot] = useState('8');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState('120');

  // Private & Confidential Fields
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [nidNumber, setNidNumber] = useState('');
  const [nidDocUrl, setNidDocUrl] = useState('');
  const [nidFileType, setNidFileType] = useState('');
  const [passportNumber, setPassportNumber] = useState('');
  const [passportDocUrl, setPassportDocUrl] = useState('');
  const [passportFileType, setPassportFileType] = useState('');

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const hydrateFromProfile = (p: Record<string, unknown>) => {
    const av = String(p.avatar || '');
    setName(String(p.name || ''));
    setEmail(String(p.email || ''));
    setPhone(String(p.phone || ''));
    setAvatar(av);
    setAvatarUrlInput(av.startsWith('data:') ? '' : av);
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
    setBookingMode(p.bookingMode === 'MANUAL' ? 'MANUAL' : 'AUTO');
    setMaxPerSlot(String(p.maxPerSlot ?? 8));
    setSlotDurationMinutes(String(p.slotDurationMinutes ?? 120));
    if (p.schedule) setSchedule(p.schedule as WeeklySchedule);
    setSignatureUrl(String(p.signatureUrl || ''));
    setNidNumber(String(p.nidNumber || ''));
    setNidDocUrl(String(p.nidDocUrl || ''));
    setNidFileType(String(p.nidFileType || ''));
    setPassportNumber(String(p.passportNumber || ''));
    setPassportDocUrl(String(p.passportDocUrl || ''));
    setPassportFileType(String(p.passportFileType || ''));
    if (p.analytics) setAnalytics(p.analytics as DoctorAnalytics);
  };

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem('aura_cached_doc_profile');
      if (cached) {
        hydrateFromProfile(JSON.parse(cached));
        setLoading(false);
      }
    } catch {}

    fetch('/api/doctors/profile', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to load profile.');
        hydrateFromProfile(data.profile);
        try {
          sessionStorage.setItem(
            'aura_cached_doc_profile',
            JSON.stringify({
              ...data.profile,
              avatar: '',
              signatureUrl: '',
              nidDocUrl: '',
              passportDocUrl: '',
            })
          );
        } catch {}
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const syncCachedUser = (profileData: Record<string, unknown>) => {
    const existing = readCachedUser();
    if (existing) {
      writeCachedUser({
        ...existing,
        name: String(profileData.name || existing.name),
        avatar: typeof profileData.avatar === 'string' && profileData.avatar ? profileData.avatar : undefined,
        phone: typeof profileData.phone === 'string' && profileData.phone ? profileData.phone : undefined,
      });
    }
    window.dispatchEvent(new Event('aura_auth_change'));
  };

  const addSlotLabel = (day: WeekDay, label: string) => {
    setError('');
    if (schedule[day].includes(label)) {
      setSuccess(`${label} is already added for ${day}.`);
      return;
    }
    setSchedule((prev) => ({
      ...prev,
      [day]: prev[day].includes(label)
        ? prev[day]
        : [...prev[day], label].sort((a, b) => timeInputValue(a).localeCompare(timeInputValue(b))),
    }));
    setSuccess(`Added ${label} to ${day}. Click "Save Schedule" to save.`);
  };

  const addTime = (day: WeekDay) => {
    const value = draftTimes[day];
    if (!value) {
      try {
        (timeInputRefs.current[day] as HTMLInputElement & { showPicker?: () => void })?.showPicker?.();
      } catch {}
      timeInputRefs.current[day]?.focus();
      setQuickPickerDay((prev) => (prev === day ? null : day));
      setError('');
      return;
    }
    const label = timeLabel(value);
    addSlotLabel(day, label);
    setDraftTimes((prev) => ({ ...prev, [day]: '' }));
    setQuickPickerDay(null);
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
    setSuccess(`Copied ${sourceDay} slots.`);
    setError('');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('Uploading photo...');
    setSaving(true);
    try {
      const rawUrl = await readImageAsDataUrl(file);
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: rawUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      hydrateFromProfile(data.profile);
      syncCachedUser(data.profile);
      setSuccess('Profile photo updated.');
    } catch (err) {
      setSuccess('');
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleClearAvatar = async () => {
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: '' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove photo.');
      hydrateFromProfile(data.profile);
      syncCachedUser(data.profile);
      setSuccess('Photo removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('Saving signature...');
    setSaving(true);
    try {
      const rawUrl = await readImageAsDataUrl(file);
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signatureUrl: rawUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save signature.');
      hydrateFromProfile(data.profile);
      setSuccess('Signature saved.');
    } catch (err) {
      setSuccess('');
      setError(err instanceof Error ? err.message : 'Could not save signature.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handleIdentityDocUpload = async (
    kind: 'nid' | 'passport',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess(`Uploading ${kind === 'nid' ? 'NID' : 'Passport'} document...`);
    setSaving(true);
    try {
      const rawUrl = await readImageAsDataUrl(file, true);
      const payload =
        kind === 'nid'
          ? { nidNumber: nidNumber.trim(), nidDocUrl: rawUrl }
          : { passportNumber: passportNumber.trim(), passportDocUrl: rawUrl };
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      hydrateFromProfile(data.profile);
      setSuccess(`${kind === 'nid' ? 'NID' : 'Passport'} document uploaded & saved.`);
    } catch (err) {
      setSuccess('');
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    const effectiveAvatar = avatarUrlInput.trim() || (avatar.startsWith('data:') ? avatar : '');

    try {
      const res = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          avatar: effectiveAvatar,
          phone: phone.trim(),
          degrees: degrees.trim(),
          specialization: specialization.trim(),
          department: department.trim(),
          experienceYears: Number(experienceYears),
          hospital: hospital.trim(),
          bio: bio.trim(),
          consultationFee: Number(fee),
          isOnLeave,
          bookingMode,
          maxPerSlot: Number(maxPerSlot) || 8,
          slotDurationMinutes: Number(slotDurationMinutes) || 120,
          schedule,
          signatureUrl: signatureUrl || '',
          nidNumber: nidNumber.trim(),
          nidDocUrl: nidDocUrl || '',
          passportNumber: passportNumber.trim(),
          passportDocUrl: passportDocUrl || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save changes.');
      hydrateFromProfile(data.profile);
      syncCachedUser(data.profile);
      setSuccess('Saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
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
      if (!res.ok) throw new Error(data.error || 'Could not update status.');
      hydrateFromProfile(data.profile);
      setSuccess(nextLeave ? 'Marked On Leave — bookings paused.' : 'Marked Available for bookings.');
    } catch (err) {
      setIsOnLeave(!nextLeave);
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 6) {
      setPasswordError('Minimum 6 characters required.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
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
      if (!res.ok) throw new Error(data.error || 'Could not update password.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const navOptions: Array<{ id: ProfileTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'schedule', label: 'Schedule', icon: CalendarClock },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'privacy', label: 'Signature & Privacy', icon: FileSignature },
    { id: 'security', label: 'Security', icon: KeyRound },
  ];

  return (
    <div className="min-h-screen pt-6 pb-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-5">
      {/* Top Action Strip */}
      <div className="flex items-center justify-between gap-3">
        <BackButton label="Dashboard" href="/dashboard" />
        {!loading && (
          <button
            type="button"
            onClick={handleToggleLeave}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              isOnLeave
                ? 'bg-rose-500/15 border-rose-500/35 text-rose-200 hover:bg-rose-500/25'
                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            {isOnLeave ? <PauseCircle className="w-4 h-4 text-rose-400" /> : <PlayCircle className="w-4 h-4 text-emerald-400" />}
            <span>{isOnLeave ? 'On Leave' : 'Available'}</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="glass-card rounded-2xl p-8 border border-white/10 text-sm text-slate-400 text-center">
          Loading profile...
        </div>
      ) : (
        <>
          {/* Front Doctor Profile Card */}
          <section className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              {/* Interactive Avatar Upload */}
              <div className="relative w-24 h-24 shrink-0 group">
                <img
                  src={avatar || FALLBACK_DOCTOR_AVATAR}
                  alt={name || 'Doctor'}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_DOCTOR_AVATAR) {
                      e.currentTarget.src = FALLBACK_DOCTOR_AVATAR;
                    }
                  }}
                  className="w-24 h-24 rounded-2xl object-cover border-2 border-emerald-500/40 bg-slate-900 shadow-lg"
                />
                <label
                  title="Upload profile photo"
                  className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-95"
                >
                  <Camera className="w-4 h-4" />
                  <input type="file" accept="image/*,.heic,.heif" className="hidden" onChange={handleAvatarUpload} />
                </label>
                {avatar && (
                  <button
                    type="button"
                    onClick={handleClearAvatar}
                    title="Remove photo"
                    className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-slate-900/90 hover:bg-rose-500 text-slate-300 hover:text-white border border-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Clean Identity Summary */}
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">
                    {name || 'Doctor Name'}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      verificationStatus === 'VERIFIED'
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {bmdcRegNum || verificationStatus}
                  </span>
                </div>

                <p className="text-sm text-emerald-400 font-semibold truncate">
                  {specialization} {degrees ? `· ${degrees}` : ''}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 text-xs text-slate-300">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    {hospital}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-white/5 text-xs text-slate-300">
                    {experienceYears} yrs exp
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-xs font-bold text-emerald-300">
                    {formatCurrencyBDT(Number(fee) || 0)}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 text-xs font-bold text-amber-300">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {rating.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Compact Option Text Bar */}
          <nav
            aria-label="Profile options"
            className="flex items-center gap-1 overflow-x-auto p-1 rounded-2xl bg-slate-900/70 border border-white/10"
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
                  className={`flex-1 min-w-fit flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Feedback */}
          {error && (
            <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs sm:text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs sm:text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* TAB 1: PROFILE */}
          {activeTab === 'profile' && (
            <form onSubmit={saveSettings} className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Degrees</label>
                  <input
                    type="text"
                    required
                    value={degrees}
                    onChange={(e) => setDegrees(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Department</label>
                  <select
                    value={DEPARTMENT_OPTIONS.includes(department) ? department : 'Other'}
                    onChange={(e) => {
                      if (e.target.value !== 'Other') setDepartment(e.target.value);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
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
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Specialization</label>
                  <input
                    type="text"
                    required
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Hospital / Chamber</label>
                  <input
                    type="text"
                    required
                    value={hospital}
                    onChange={(e) => setHospital(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1.5">Experience (Yrs)</label>
                    <input
                      type="number"
                      min="0"
                      max="75"
                      required
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1.5">Fee (BDT)</label>
                    <input
                      type="number"
                      min="0"
                      max="1000000"
                      step="50"
                      required
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Clean Photo URL optional input without raw base64 noise */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Photo Link (Optional)</label>
                  <input
                    type="text"
                    value={avatarUrlInput}
                    onChange={(e) => setAvatarUrlInput(e.target.value)}
                    placeholder="https://... or click camera on photo"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Clinical Bio</label>
                  <input
                    type="text"
                    maxLength={1000}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Short clinical summary..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Upload Photo</span>
                  <input type="file" accept="image/*,.heic,.heif" className="hidden" onChange={handleAvatarUpload} />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-sm hover:brightness-110 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: WEEKLY SCHEDULE */}
          {activeTab === 'schedule' && (
            <form onSubmit={saveSettings} className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                <span className="text-sm font-bold text-white">Weekly Consultation Slots</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyDaySlotsToTargets('Monday', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'])
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Mon → Weekdays</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyDaySlotsToTargets('Monday', WEEK_DAYS)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Mon → All</span>
                  </button>
                  {WEEK_DAYS.some((d) => schedule[d].length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSchedule(emptyWeeklySchedule());
                        setSuccess('All weekly slots cleared. Add your custom times or click Save Schedule.');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear All</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Queue, Duration & Booking Mode Controls */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    Booking Approval Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBookingMode('AUTO')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        bookingMode === 'AUTO'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      ⚡ Auto-Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookingMode('MANUAL')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        bookingMode === 'MANUAL'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      🛡️ Manual Review
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {bookingMode === 'AUTO'
                      ? 'ব্যস্ত থাকলে প্রতিটি বুকিং অটো কনফার্ম হয়ে সিরিয়াল টোকেন পাবে।'
                      : 'প্রতিটি রিকোয়েস্ট আপনার রিভিউয়ের পর কনফার্ম হবে।'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    Slot Duration (সময়কাল)
                  </label>
                  <select
                    value={slotDurationMinutes}
                    onChange={(e) => setSlotDurationMinutes(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
                    {SLOT_DURATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={String(opt.value)}>
                        {opt.label} per slot
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400">
                    বেশি সময় ফ্রি থাকলে স্লটের সময়কাল বাড়িয়ে নিতে পারবেন (যেমন ৩-৬ ঘণ্টা)।
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    Max Patients Per Slot (Token Limit)
                  </label>
                  <select
                    value={maxPerSlot}
                    onChange={(e) => setMaxPerSlot(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    {[1, 2, 4, 6, 8, 10, 12, 15, 20, 25, 30].map((num) => (
                      <option key={num} value={String(num)}>
                        {num} Patient{num > 1 ? 's' : ''} per {formatSlotDurationLabel(Number(slotDurationMinutes) || 120)} slot
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400">
                    একটি স্লটে সর্বোচ্চ {maxPerSlot} জন সিরিয়াল টোকেন অনুযায়ী ভিডিও কলে কথা বলতে পারবেন।
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {WEEK_DAYS.map((day) => (
                  <div key={day} className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white w-24">{day}</span>
                        {schedule[day].length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSchedule((prev) => ({ ...prev, [day]: [] }))}
                            className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-rose-300/80 hover:text-rose-300 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          ref={(el) => {
                            timeInputRefs.current[day] = el;
                          }}
                          type="time"
                          aria-label={`Add time for ${day}`}
                          value={draftTimes[day] || ''}
                          onChange={(e) => setDraftTimes((prev) => ({ ...prev, [day]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addTime(day);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={() => addTime(day)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            draftTimes[day]
                              ? 'bg-emerald-500 text-slate-950 hover:brightness-110 shadow-sm shadow-emerald-500/20'
                              : quickPickerDay === day
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {draftTimes[day] ? 'Add' : quickPickerDay === day ? 'Close' : 'Add'}
                        </button>
                      </div>
                    </div>

                    {quickPickerDay === day && (
                      <div className="rounded-xl border border-cyan-500/25 bg-slate-950/60 p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-cyan-300">
                            {day}-র জন্য সময় সেট করে যোগ করুন:
                          </span>
                          <button
                            type="button"
                            onClick={() => setQuickPickerDay(null)}
                            className="text-slate-400 hover:text-white cursor-pointer"
                            aria-label="Close time picker"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Hour"
                            value={manualHour}
                            onChange={(e) => setManualHour(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white"
                          >
                            {Array.from({ length: 12 }, (_, idx) => String(idx + 1).padStart(2, '0')).map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                          <span className="text-slate-400 font-bold">:</span>
                          <select
                            aria-label="Minute"
                            value={manualMinute}
                            onChange={(e) => setManualMinute(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white"
                          >
                            {['00', '15', '30', '45'].map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="AM or PM"
                            value={manualPeriod}
                            onChange={(e) => setManualPeriod(e.target.value as 'AM' | 'PM')}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white"
                          >
                            <option value="AM">AM</option>
                            <option value="PM">PM</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              addSlotLabel(day, `${manualHour}:${manualMinute} ${manualPeriod}`);
                              setQuickPickerDay(null);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Slot</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {schedule[day].length === 0 ? (
                        <span className="text-[11px] text-slate-500 px-2 py-0.5 rounded-md bg-white/[0.03]">Off</span>
                      ) : (
                        schedule[day].map((slot) => (
                          <span
                            key={slot}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-xs font-semibold text-emerald-200"
                          >
                            <Clock className="w-3 h-3" />
                            <span>{formatSlotTimeRange(slot, Number(slotDurationMinutes) || 120)}</span>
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

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-sm hover:brightness-110 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Schedule'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: PRIVATE ANALYTICS */}
          {activeTab === 'analytics' && (
            <section className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Lock className="w-3.5 h-3.5" />
                  Private Analytics
                </span>
                <span className="text-xs text-slate-400">{totalReviews} patient reviews</span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">Appointments</div>
                  <div className="text-2xl font-black text-white mt-1">{analytics.totalAppointments}</div>
                  <div className="text-[11px] text-cyan-400 mt-0.5">{analytics.confirmedAppointments} confirmed</div>
                </div>
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">Completed</div>
                  <div className="text-2xl font-black text-white mt-1">{analytics.completedAppointments}</div>
                  <div className="text-[11px] text-emerald-400 mt-0.5">{analytics.paidAppointments} paid</div>
                </div>
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">Revenue</div>
                  <div className="text-2xl font-black text-emerald-300 mt-1">
                    {formatCurrencyBDT(analytics.totalRevenueBDT)}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4">
                  <div className="text-xs text-slate-400">Prescriptions</div>
                  <div className="text-2xl font-black text-white mt-1">{analytics.totalPrescriptions}</div>
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: SIGNATURE & PRIVACY */}
          {activeTab === 'privacy' && (
            <form onSubmit={saveSettings} className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Login Email</label>
                  <input
                    type="email"
                    disabled
                    value={email}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/40 border border-white/10 text-sm text-slate-400 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Private Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+88017..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <FileSignature className="w-4 h-4 text-emerald-400" />
                    <span>Digital Signature</span>
                  </div>
                  {signatureUrl ? (
                    <div className="rounded-xl bg-white p-2.5 inline-block border border-slate-300">
                      <img src={signatureUrl} alt="Digital Signature" className="h-12 max-w-[200px] object-contain" />
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500">No signature uploaded</div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{signatureUrl ? 'Change' : 'Upload Signature'}</span>
                    <input type="file" accept="image/*,.heic,.heif" className="hidden" onChange={handleSignatureUpload} />
                  </label>
                  {signatureUrl && (
                    <button
                      type="button"
                      onClick={() => setSignatureUrl('')}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* National ID (NID) Document */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <label className="text-sm font-bold text-white flex items-center gap-2 mb-1.5">
                      <CreditCard className="w-4 h-4 text-cyan-400" />
                      <span>National ID (NID)</span>
                    </label>
                    <input
                      type="text"
                      value={nidNumber}
                      onChange={(e) => setNidNumber(e.target.value)}
                      placeholder="Enter NID Number"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0 sm:pt-5">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{nidDocUrl ? 'Replace NID' : 'Upload NID'}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf,.heic,.heif"
                        className="hidden"
                        onChange={(e) => void handleIdentityDocUpload('nid', e)}
                      />
                    </label>
                    {nidDocUrl && (
                      <button
                        type="button"
                        onClick={() => setNidDocUrl('')}
                        className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {nidDocUrl ? (
                  nidFileType === 'application/pdf' || nidDocUrl.startsWith('data:application/pdf') ? (
                    <a
                      href={nidDocUrl}
                      download="Doctor_NID.pdf"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-emerald-300 text-xs font-semibold"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>NID PDF Uploaded</span>
                    </a>
                  ) : (
                    <img src={nidDocUrl} alt="Doctor NID" className="max-h-32 rounded-xl border border-white/15 object-contain bg-white/95 p-1" />
                  )
                ) : (
                  <div className="text-xs text-slate-500">No NID document uploaded</div>
                )}
              </div>

              {/* Passport Document */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1">
                    <label className="text-sm font-bold text-white flex items-center gap-2 mb-1.5">
                      <CreditCard className="w-4 h-4 text-emerald-400" />
                      <span>Passport</span>
                    </label>
                    <input
                      type="text"
                      value={passportNumber}
                      onChange={(e) => setPassportNumber(e.target.value)}
                      placeholder="Enter Passport Number"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0 sm:pt-5">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{passportDocUrl ? 'Replace Passport' : 'Upload Passport'}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf,.heic,.heif"
                        className="hidden"
                        onChange={(e) => void handleIdentityDocUpload('passport', e)}
                      />
                    </label>
                    {passportDocUrl && (
                      <button
                        type="button"
                        onClick={() => setPassportDocUrl('')}
                        className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {passportDocUrl ? (
                  passportFileType === 'application/pdf' || passportDocUrl.startsWith('data:application/pdf') ? (
                    <a
                      href={passportDocUrl}
                      download="Doctor_Passport.pdf"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-emerald-300 text-xs font-semibold"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Passport PDF Uploaded</span>
                    </a>
                  ) : (
                    <img src={passportDocUrl} alt="Doctor Passport" className="max-h-32 rounded-xl border border-white/15 object-contain bg-white/95 p-1" />
                  )
                ) : (
                  <div className="text-xs text-slate-500">No Passport document uploaded</div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-sm hover:brightness-110 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
            </form>
          )}

          {/* TAB 5: SECURITY */}
          {activeTab === 'security' && (
            <form onSubmit={handlePasswordChange} className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">Change Password</span>
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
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
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Current Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">New Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Confirm Password</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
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
                  <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
