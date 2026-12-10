'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BellRing,
  Calendar,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Droplets,
  FileText,
  HeartPulse,
  MapPin,
  RefreshCw,
  Save,
  ShieldCheck,
  Upload,
  User as UserIcon,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import BackButton from '@/components/BackButton';
import { readCachedUser, writeCachedUser } from '@/lib/client-auth-cache';
import { AppointmentData } from '@/lib/types';

type PatientTab = 'details' | 'nid' | 'medical' | 'requests';

const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const FALLBACK_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200';

function readFileAsDataUrl(file: File, allowPdf = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const isImage =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp|svg|heic|heif|avif)$/i.test(file.name);
    const isPdf = allowPdf && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
    if (!isImage && !isPdf) {
      reject(new Error(allowPdf ? 'Choose an image or PDF file.' : 'Choose a valid image file.'));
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

export default function PatientProfilePage() {
  const [activeTab, setActiveTab] = useState<PatientTab>('details');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Core profile fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Male');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [address, setAddress] = useState('');

  // NID fields
  const [nidNumber, setNidNumber] = useState('');
  const [nidDocUrl, setNidDocUrl] = useState('');
  const [nidFileType, setNidFileType] = useState('');

  // Medical summary fields
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [currentMedications, setCurrentMedications] = useState('');
  const [emergencyNotes, setEmergencyNotes] = useState('');

  // Sent booking requests status tracking
  const [requests, setRequests] = useState<AppointmentData[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestFilter, setRequestFilter] = useState<'ALL' | 'PENDING' | 'CONFIRMED' | 'CANCELLED'>('ALL');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const res = await fetch('/api/appointments', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && Array.isArray(data.appointments)) {
        setRequests(data.appointments);
        try {
          sessionStorage.setItem('aura_cached_appointments_SELF', JSON.stringify(data.appointments));
        } catch {}
      }
    } catch {
      // Keep previous list on transient network error
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  const handleCancelRequest = async (appointmentId: string) => {
    setCancellingId(appointmentId);
    setError('');
    setSuccess('');
    const previous = requests;
    const nextList = requests.map((item) =>
      item.id === appointmentId
        ? {
            ...item,
            status: 'CANCELLED' as const,
            timeSlot: `${item.timeSlot} (Cancelled-${item.id.slice(0, 4)})`,
          }
        : item
    );
    setRequests(nextList);
    try {
      sessionStorage.setItem('aura_cached_appointments_SELF', JSON.stringify(nextList));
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
      setSuccess('Booking cancelled and slot released for doctor.');
      loadRequests();
    } catch (err) {
      setRequests(previous);
      setError(err instanceof Error ? err.message : 'Cancel failed.');
      window.dispatchEvent(new Event('aura_appointments_updated'));
    } finally {
      setCancellingId(null);
    }
  };

  const hydrate = (p: Record<string, unknown>) => {
    setName(String(p.name || ''));
    setEmail(String(p.email || ''));
    setPhone(String(p.phone || ''));
    setAvatar(String(p.avatar || ''));
    setDateOfBirth(String(p.dateOfBirth || ''));
    setGender(String(p.gender || 'Male'));
    setBloodGroup(String(p.bloodGroup || 'O+'));
    setWeight(String(p.weight || ''));
    setHeight(String(p.height || ''));
    setAddress(String(p.address || ''));
    const rawNid = String(p.nidNumber || '');
    setNidNumber(rawNid === 'National ID' ? '' : rawNid);
    setNidDocUrl(String(p.nidDocUrl || ''));
    setNidFileType(String(p.nidFileType || ''));
    setAllergies(String(p.allergies || ''));
    setChronicConditions(String(p.chronicConditions || ''));
    setCurrentMedications(String(p.currentMedications || ''));
    setEmergencyNotes(String(p.emergencyNotes || ''));
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reqTab = params.get('tab');
    if (reqTab === 'requests' || reqTab === 'nid' || reqTab === 'medical' || reqTab === 'details') {
      setActiveTab(reqTab);
    }

    // 0ms instant cache hydration before network refresh
    try {
      const cachedProf = sessionStorage.getItem('aura_cached_patient_profile');
      if (cachedProf) {
        hydrate(JSON.parse(cachedProf));
        setLoading(false);
      }
      const cachedApts = sessionStorage.getItem('aura_cached_appointments_SELF');
      if (cachedApts) {
        const parsedApts = JSON.parse(cachedApts);
        if (Array.isArray(parsedApts)) setRequests(parsedApts);
      }
    } catch {}

    Promise.all([
      fetch('/api/patient/profile', { cache: 'no-store' }).then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to load profile.');
        return data.profile;
      }),
      fetch('/api/appointments', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([profile, aptData]) => {
        hydrate(profile);
        try {
          sessionStorage.setItem(
            'aura_cached_patient_profile',
            JSON.stringify({ ...profile, avatar: '', nidDocUrl: '' })
          );
        } catch {}
        if (aptData && Array.isArray(aptData.appointments)) {
          setRequests(aptData.appointments);
          try {
            sessionStorage.setItem('aura_cached_appointments_SELF', JSON.stringify(aptData.appointments));
          } catch {}
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const syncHeader = (p: Record<string, unknown>) => {
    const existing = readCachedUser();
    if (existing) {
      const rawAv = typeof p.avatar === 'string' ? p.avatar : '';
      const resolvedAv = !rawAv
        ? undefined
        : rawAv.startsWith('data:')
          ? `/api/avatar/${existing.id}?v=${rawAv.length}`
          : rawAv;
      writeCachedUser({
        ...existing,
        name: String(p.name || existing.name),
        avatar: resolvedAv,
        phone: typeof p.phone === 'string' && p.phone ? p.phone : undefined,
      });
    }
    window.dispatchEvent(new Event('aura_auth_change'));
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('Uploading photo...');
    setSaving(true);
    try {
      const dataUrl = await readFileAsDataUrl(file, false);
      const res = await fetch('/api/patient/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not upload photo.');
      hydrate(data.profile);
      syncHeader(data.profile);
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
      const res = await fetch('/api/patient/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: '' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove photo.');
      hydrate(data.profile);
      syncHeader(data.profile);
      setSuccess('Photo removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleNidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('Uploading NID document...');
    setSaving(true);
    try {
      const dataUrl = await readFileAsDataUrl(file, true);
      const res = await fetch('/api/patient/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nidNumber: nidNumber.trim(),
          nidDocUrl: dataUrl,
          address: address.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not upload NID.');
      hydrate(data.profile);
      setSuccess('NID document saved.');
    } catch (err) {
      setSuccess('');
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/patient/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          dateOfBirth,
          gender,
          bloodGroup,
          weight: weight.trim(),
          height: height.trim(),
          address: address.trim(),
          nidNumber: nidNumber.trim(),
          nidDocUrl: nidDocUrl || '',
          allergies: allergies.trim(),
          chronicConditions: chronicConditions.trim(),
          currentMedications: currentMedications.trim(),
          emergencyNotes: emergencyNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save profile.');
      hydrate(data.profile);
      syncHeader(data.profile);
      setSuccess('Profile saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const acceptedCount = requests.filter((r) => r.status === 'CONFIRMED').length;

  const tabs: Array<{
    id: PatientTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'amber' | 'emerald';
  }> = [
    { id: 'details', label: 'Profile', icon: UserIcon },
    { id: 'nid', label: 'NID Document', icon: CreditCard },
    { id: 'medical', label: 'Medical History', icon: HeartPulse },
    {
      id: 'requests',
      label: 'Booking Requests',
      icon: CalendarClock,
      badge: pendingCount > 0 ? pendingCount : acceptedCount > 0 ? acceptedCount : undefined,
      badgeTone: pendingCount > 0 ? 'amber' : 'emerald',
    },
  ];

  return (
    <div className="min-h-screen pt-6 pb-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <BackButton label="Dashboard" href="/dashboard" />
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
            nidDocUrl || nidNumber
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{nidDocUrl || nidNumber ? 'NID Added' : 'NID Pending'}</span>
        </span>
      </div>

      {loading ? (
        <div className="glass-card rounded-2xl p-8 border border-white/10 text-sm text-slate-400 text-center">
          Loading profile...
        </div>
      ) : (
        <>
          {/* Front Patient Profile Overview */}
          <section className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="relative w-24 h-24 shrink-0 group">
                <img
                  src={avatar || FALLBACK_AVATAR}
                  alt={name || 'Patient'}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_AVATAR) {
                      e.currentTarget.src = FALLBACK_AVATAR;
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

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">
                    {name || 'Patient'}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                    <Droplets className="w-3 h-3" />
                    {bloodGroup}
                  </span>
                </div>

                <p className="text-xs text-slate-400 truncate">
                  {email} {phone ? `· ${phone}` : ''}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-slate-300">
                  {nidNumber && (
                    <span className="px-2.5 py-1 rounded-lg bg-white/5">NID: {nidNumber}</span>
                  )}
                  {address && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {address}
                    </span>
                  )}
                </div>
              </div>

              {/* Request Status Tracker Icon */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('requests');
                  loadRequests();
                }}
                title="View Sent Doctor Requests (Pending / Accepted)"
                className={`relative shrink-0 inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-95 ${
                  pendingCount > 0
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/20'
                    : acceptedCount > 0
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-black/20">
                  <BellRing className="w-4 h-4" />
                  {pendingCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                  )}
                </div>
                <div className="leading-tight">
                  <span className="block text-[10px] font-bold uppercase tracking-wider opacity-80">
                    Request Status
                  </span>
                  <span className="block text-xs font-extrabold">
                    {pendingCount > 0
                      ? `${pendingCount} Pending`
                      : acceptedCount > 0
                        ? `${acceptedCount} Accepted`
                        : `${requests.length} Sent`}
                  </span>
                </div>
              </button>
            </div>
          </section>

          {/* Option Text Bar */}
          <nav className="flex items-center gap-1 overflow-x-auto p-1 rounded-2xl bg-slate-900/70 border border-white/10">
            {tabs.map((item) => {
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
                    if (item.id === 'requests') loadRequests();
                  }}
                  className={`flex-1 min-w-fit flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                        isActive
                          ? 'bg-slate-950/20 text-slate-950'
                          : item.badgeTone === 'amber'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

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

          {activeTab !== 'requests' ? (
          <form onSubmit={saveAll} className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 space-y-5">
            {activeTab === 'details' && (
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
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+88017..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Date of Birth</label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1.5">Gender</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1.5">Blood Group</label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Height / Weight</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={height}
                      onChange={(e) => setHeight(e.target.value)}
                      placeholder="5 ft 8 in"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      placeholder="68 kg"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Dhanmondi, Dhaka"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {activeTab === 'nid' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">National ID (NID) Number</label>
                  <input
                    type="text"
                    value={nidNumber}
                    onChange={(e) => setNidNumber(e.target.value)}
                    placeholder="Enter 10 or 17 digit NID number"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-400" />
                      <span>NID Document (Photo / PDF)</span>
                    </div>
                    {nidDocUrl ? (
                      nidFileType === 'application/pdf' || nidDocUrl.startsWith('data:application/pdf') ? (
                        <a
                          href={nidDocUrl}
                          download="Patient_NID.pdf"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-300 text-xs font-bold"
                        >
                          <FileText className="w-4 h-4" />
                          <span>PDF Uploaded (Download)</span>
                        </a>
                      ) : (
                        <img
                          src={nidDocUrl}
                          alt="Patient NID"
                          className="max-h-36 rounded-xl border border-white/15 object-contain bg-white/95 p-1"
                        />
                      )
                    ) : (
                      <div className="text-xs text-slate-500">No NID image uploaded yet</div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{nidDocUrl ? 'Replace NID' : 'Upload NID'}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf,.heic,.heif"
                        className="hidden"
                        onChange={handleNidUpload}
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
              </div>
            )}

            {activeTab === 'medical' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Known Allergies</label>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="e.g. Penicillin, Dust"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Chronic Conditions</label>
                  <input
                    type="text"
                    value={chronicConditions}
                    onChange={(e) => setChronicConditions(e.target.value)}
                    placeholder="e.g. Hypertension, Diabetes"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Current Medicines</label>
                  <input
                    type="text"
                    value={currentMedications}
                    onChange={(e) => setCurrentMedications(e.target.value)}
                    placeholder="Ongoing medications"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 mb-1.5">Doctor / Emergency Notes</label>
                  <textarea
                    rows={2}
                    value={emergencyNotes}
                    onChange={(e) => setEmergencyNotes(e.target.value)}
                    placeholder="Important clinical notes..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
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
                <span>{saving ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
          ) : (
            <section className="glass-card rounded-3xl p-5 sm:p-6 border border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-cyan-400" />
                    <span>Booking Request Status</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ডাক্তার আপনার রিকোয়েস্ট গ্রহণ (Accepted) করেছেন নাকি এখনো পেন্ডিং (Pending) তা এখানে দেখুন।
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={loadRequests}
                    disabled={requestsLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${requestsLoading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <Link
                    href="/doctors"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-extrabold hover:brightness-110"
                  >
                    <span>Book Doctor</span>
                  </Link>
                </div>
              </div>

              {/* Status Summary / Filter Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRequestFilter('ALL')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    requestFilter === 'ALL'
                      ? 'bg-cyan-500/15 border-cyan-500/40'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <p className="text-[11px] font-bold text-slate-400">All Doctors</p>
                  <p className="text-lg font-black text-white">{requests.length}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setRequestFilter('PENDING')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    requestFilter === 'PENDING'
                      ? 'bg-amber-500/20 border-amber-500/50'
                      : 'bg-amber-500/10 border-amber-500/25 hover:bg-amber-500/15'
                  }`}
                >
                  <p className="text-[11px] font-bold text-amber-600 dark:text-amber-300">Pending</p>
                  <p className="text-lg font-black text-amber-700 dark:text-amber-200">{pendingCount}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setRequestFilter('CONFIRMED')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    requestFilter === 'CONFIRMED'
                      ? 'bg-emerald-500/20 border-emerald-500/50'
                      : 'bg-emerald-500/10 border-emerald-500/25 hover:bg-emerald-500/15'
                  }`}
                >
                  <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300">Accepted</p>
                  <p className="text-lg font-black text-emerald-700 dark:text-emerald-200">{acceptedCount}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setRequestFilter('CANCELLED')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    requestFilter === 'CANCELLED'
                      ? 'bg-rose-500/20 border-rose-500/50'
                      : 'bg-rose-500/10 border-rose-500/25 hover:bg-rose-500/15'
                  }`}
                >
                  <p className="text-[11px] font-bold text-rose-600 dark:text-rose-300">Declined</p>
                  <p className="text-lg font-black text-rose-700 dark:text-rose-200">
                    {requests.filter((r) => r.status === 'CANCELLED').length}
                  </p>
                </button>
              </div>

              {requestsLoading && requests.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">Loading booking requests...</div>
              ) : requests.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white/5 border border-white/10 text-center space-y-2">
                  <CalendarClock className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-white">No booking requests sent yet</p>
                  <p className="text-xs text-slate-400">
                    ডাক্তার বুক করলে এখানে Pending / Accepted স্ট্যাটাস দেখাবে।
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {requests
                    .filter((item) => requestFilter === 'ALL' || item.status === requestFilter)
                    .map((reqItem) => {
                    const isPending = reqItem.status === 'PENDING';
                    const isAccepted = reqItem.status === 'CONFIRMED';
                    const isDeclined = reqItem.status === 'CANCELLED';
                    const docName = reqItem.doctor?.user?.name || 'Specialist';
                    return (
                      <div
                        key={reqItem.id}
                        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isPending
                            ? 'bg-amber-500/5 border-amber-500/30'
                            : isAccepted
                              ? 'bg-emerald-500/5 border-emerald-500/30'
                              : isDeclined
                                ? 'bg-rose-500/5 border-rose-500/25'
                                : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-extrabold text-white">{docName}</p>
                            {isPending && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                <Clock className="w-3 h-3" />
                                Pending Review
                              </span>
                            )}
                            {isAccepted && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                Accepted
                              </span>
                            )}
                            {reqItem.queueInfo?.serialNumber && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                                Token #{reqItem.queueInfo.serialNumber}
                                {isAccepted && reqItem.queueInfo.nowServingSerial
                                  ? reqItem.queueInfo.isMyTurn
                                    ? ' · Your Turn!'
                                    : ` · Serving #${reqItem.queueInfo.nowServingSerial}`
                                  : ''}
                              </span>
                            )}
                            {isDeclined && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                                <XCircle className="w-3 h-3" />
                                {reqItem.timeSlot.includes('(Cancelled-') ? 'Cancelled' : 'Declined'}
                              </span>
                            )}
                            {reqItem.status === 'COMPLETED' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                                <CheckCircle2 className="w-3 h-3" />
                                Completed
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-400">
                            {reqItem.doctor?.specialization || 'Specialist'} · {reqItem.doctor?.hospital || 'Clinic'}
                          </p>
                          <p className="text-xs font-semibold text-slate-300 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                              {reqItem.appointmentDate}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-emerald-400" />
                              {reqItem.timeSlot.replace(/\s*\((Declined|Cancelled)-[^)]+\)/, '')}
                            </span>
                            {reqItem.submittedDocs && reqItem.submittedDocs.length > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] text-slate-300">
                                {reqItem.submittedDocs.length} prior Rx attached
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {(isPending || isAccepted) && (
                            <button
                              type="button"
                              disabled={cancellingId === reqItem.id}
                              onClick={() => handleCancelRequest(reqItem.id)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{cancellingId === reqItem.id ? 'Cancelling...' : 'Cancel'}</span>
                            </button>
                          )}
                          {isAccepted && (
                            <Link
                              href={`/consult/${reqItem.id}`}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs hover:bg-emerald-400 transition-colors"
                            >
                              <Video className="w-3.5 h-3.5" />
                              <span>Join Consult</span>
                            </Link>
                          )}
                          {isPending && (
                            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-300 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                              Waiting for Doctor
                            </span>
                          )}
                          {isDeclined && (
                            <Link
                              href="/doctors"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200"
                            >
                              Book Another Slot
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
