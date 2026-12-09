'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users,
  Plus,
  HeartPulse,
  Pill,
  FileText,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Trash2,
  ArrowRight,
  X,
  Droplets,
  ShieldAlert,
  UserCheck,
  Sparkles,
  Phone,
  Check,
} from 'lucide-react';
import BackButton from '@/components/BackButton';
import { ActiveFamilyProfile, FamilyMemberData, UserSession } from '@/lib/types';
import {
  AVATAR_COLOR_STYLES,
  FAMILY_PROFILE_CHANGE_EVENT,
  FAMILY_RELATIONSHIPS,
  getActiveFamilyProfile,
  getAvatarColorStyle,
  setActiveFamilyProfile,
} from '@/lib/family-profile';

interface SelfStats {
  activeMedications: number;
  takenTodayCount: number;
  pendingTodayCount: number;
  overdueMedications: { id: string; medicineName: string; dosage: string; timing: string; timeString: string }[];
  vitalsCount: number;
  latestBp?: string | null;
  latestGlucose?: string | null;
  documentsCount: number;
  appointmentsCount: number;
  prescriptionsCount: number;
}

const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

const INITIAL_FORM = {
  id: '',
  name: '',
  relationship: 'Mother',
  age: '',
  gender: 'Female',
  bloodGroup: 'O+',
  phone: '',
  allergies: '',
  chronicConditions: '',
  emergencyNotes: '',
  avatarColor: 'teal',
};

export default function FamilyCareHubPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [members, setMembers] = useState<FamilyMemberData[]>([]);
  const [selfStats, setSelfStats] = useState<SelfStats | null>(null);
  const [activeProfile, setActiveProfile] = useState<ActiveFamilyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string>('');
  const [markingMedId, setMarkingMedId] = useState<string | null>(null);

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);

  const loadFamilyData = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner && !sessionStorage.getItem('aura_cached_family')) {
        setLoading(true);
      }
      const [meRes, famRes] = await Promise.all([fetch('/api/auth/me'), fetch('/api/family')]);
      const meData = await meRes.json();
      if (!meData.user) {
        router.push('/auth/login');
        return;
      }
      setUser(meData.user);

      const famData = await famRes.json();
      if (famRes.ok && famData.members) {
        setMembers(famData.members);
        setSelfStats(famData.selfStats || null);
        sessionStorage.setItem('aura_cached_family', JSON.stringify(famData.members));

        // Keep active profile metadata synced if already selected
        const currentActive = getActiveFamilyProfile();
        if (currentActive) {
          const freshMember = famData.members.find((m: FamilyMemberData) => m.id === currentActive.id);
          if (freshMember) {
            const updatedActive: ActiveFamilyProfile = {
              id: freshMember.id,
              name: freshMember.name,
              relationship: freshMember.relationship,
              avatarColor: freshMember.avatarColor,
              age: freshMember.age,
              bloodGroup: freshMember.bloodGroup,
            };
            setActiveFamilyProfile(updatedActive);
            setActiveProfile(updatedActive);
          } else {
            setActiveFamilyProfile(null);
            setActiveProfile(null);
          }
        }
      }
    } catch (err) {
      console.error('Load family hub error:', err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    router.prefetch('/dashboard');
    router.prefetch('/routine');
    router.prefetch('/doctors');
    router.prefetch('/prescriptions');

    setActiveProfile(getActiveFamilyProfile());

    const cachedUser = sessionStorage.getItem('aura_cached_user');
    const cachedFam = sessionStorage.getItem('aura_cached_family');
    if (cachedUser) {
      try {
        setUser(JSON.parse(cachedUser));
      } catch {}
    }
    if (cachedFam) {
      try {
        setMembers(JSON.parse(cachedFam));
        setLoading(false);
      } catch {}
    }

    loadFamilyData(false);

    const handleProfileChange = () => {
      setActiveProfile(getActiveFamilyProfile());
    };
    window.addEventListener(FAMILY_PROFILE_CHANGE_EVENT, handleProfileChange);
    return () => window.removeEventListener(FAMILY_PROFILE_CHANGE_EVENT, handleProfileChange);
  }, [loadFamilyData]);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(''), 4000);
  };

  const handleSelectProfile = (member: FamilyMemberData | null, navigateTo?: string) => {
    if (!member) {
      setActiveFamilyProfile(null);
      setActiveProfile(null);
      showToast(`সক্রিয় প্রোফাইল: নিজে (${user?.name || 'Primary'})`);
    } else {
      const next: ActiveFamilyProfile = {
        id: member.id,
        name: member.name,
        relationship: member.relationship,
        avatarColor: member.avatarColor,
        age: member.age,
        bloodGroup: member.bloodGroup,
      };
      setActiveFamilyProfile(next);
      setActiveProfile(next);
      showToast(`সক্রিয় প্রোফাইল পরিবর্তন হয়েছে: ${member.name} (${member.relationship})`);
    }
    if (navigateTo) {
      router.push(navigateTo);
    }
  };

  const openCreateModal = () => {
    setEditing(false);
    setForm(INITIAL_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (member: FamilyMemberData) => {
    setEditing(true);
    setForm({
      id: member.id,
      name: member.name,
      relationship: member.relationship,
      age: member.age !== null && member.age !== undefined ? String(member.age) : '',
      gender: member.gender || 'Female',
      bloodGroup: member.bloodGroup || 'O+',
      phone: member.phone || '',
      allergies: member.allergies || '',
      chronicConditions: member.chronicConditions || '',
      emergencyNotes: member.emergencyNotes || '',
      avatarColor: member.avatarColor || 'teal',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('অনুগ্রহ করে পরিবারের সদস্যের নাম লিখুন।');
      return;
    }

    try {
      setSaving(true);
      const res = await fetch('/api/family', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editing ? { id: form.id } : {}),
          name: form.name.trim(),
          relationship: form.relationship,
          age: form.age ? parseInt(form.age, 10) : null,
          gender: form.gender,
          bloodGroup: form.bloodGroup,
          phone: form.phone.trim() || null,
          allergies: form.allergies.trim() || null,
          chronicConditions: form.chronicConditions.trim() || null,
          emergencyNotes: form.emergencyNotes.trim() || null,
          avatarColor: form.avatarColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'সেভ করতে সমস্যা হয়েছে');
        return;
      }

      setModalOpen(false);
      showToast(editing ? `${form.name}-এর প্রোফাইল আপডেট হয়েছে!` : `${form.name} পরিবার হাব-এ যুক্ত হয়েছে!`);
      await loadFamilyData(false);
    } catch {
      setFormError('সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMember = async (member: FamilyMemberData) => {
    if (!confirm(`আপনি কি নিশ্চিতভাবে "${member.name}" (${member.relationship})-এর প্রোফাইল ও এর অধীনে থাকা রেকর্ডগুলো মুছে ফেলতে চান?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/family?id=${encodeURIComponent(member.id)}`, { method: 'DELETE' });
      if (res.ok) {
        if (activeProfile?.id === member.id) {
          setActiveFamilyProfile(null);
          setActiveProfile(null);
        }
        showToast(`${member.name}-এর প্রোফাইল মুছে ফেলা হয়েছে।`);
        await loadFamilyData(false);
      }
    } catch {
      showToast('প্রোফাইল মুছতে সমস্যা হয়েছে।');
    }
  };

  const handleQuickMarkTaken = async (medId: string, medName: string, ownerLabel: string) => {
    try {
      setMarkingMedId(medId);
      const res = await fetch('/api/routine', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: medId, action: 'TAKEN' }),
      });
      if (res.ok) {
        showToast(`${ownerLabel}-এর "${medName}" ডোজ সম্পন্ন হিসেবে মার্ক করা হয়েছে!`);
        await loadFamilyData(false);
      }
    } catch {
      showToast('ওষুধের ডোজ আপডেট করতে সমস্যা হয়েছে।');
    } finally {
      setMarkingMedId(null);
    }
  };

  // Collect all caregiver alerts across self + family members
  const caregiverAlerts: {
    ownerKey: string;
    ownerName: string;
    relationship: string;
    med: { id: string; medicineName: string; dosage: string; timing: string; timeString: string };
  }[] = [];

  if (selfStats?.overdueMedications?.length) {
    for (const med of selfStats.overdueMedications) {
      caregiverAlerts.push({
        ownerKey: 'SELF',
        ownerName: user?.name || 'নিজে',
        relationship: 'Self',
        med,
      });
    }
  }
  for (const m of members) {
    if (m.stats?.overdueMedications?.length) {
      for (const med of m.stats.overdueMedications) {
        caregiverAlerts.push({
          ownerKey: m.id,
          ownerName: m.name,
          relationship: m.relationship,
          med,
        });
      }
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 sm:p-7 rounded-3xl glass-card border border-cyan-500/20 bg-slate-900/60">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">
              Caregiver & Multi-Profile Suite
            </span>
            <span className="px-2 py-0.5 text-[10px] rounded-full bg-teal-500/20 text-teal-300 font-bold border border-teal-500/30">
              {members.length + 1} Active Profiles
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Users className="w-7 h-7 text-cyan-400 shrink-0" />
            <span>Family Care Hub (পরিবার হেলথ হাব)</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-2xl leading-relaxed">
            একই একাউন্ট থেকে আপনার বাবা-মা, সন্তান বা পরিবারের সবার প্রেশার/সুগার, প্রেসক্রিপশন, ওষুধের রুটিন এবং ডাক্তারের অ্যাপয়েন্টমেন্ট আলাদাভাবে পরিচালনা করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-xs sm:text-sm bg-gradient-to-r from-teal-400 via-cyan-400 to-emerald-400 text-slate-950 hover:brightness-110 shadow-xl shadow-cyan-500/20 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>পরিবারের সদস্য যোগ করুন</span>
          </button>
        </div>
      </div>

      {/* Toast Confirmation */}
      {toast && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm font-semibold flex items-center gap-2.5 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Caregiver Adherence Alert Banner */}
      {caregiverAlerts.length > 0 && (
        <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-amber-950/60 via-rose-950/40 to-slate-900/90 border border-amber-500/40 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  কেয়ারগিভার মেডিকেশন অ্যালার্ট ({caregiverAlerts.length} টি বকেয়া ডোজ)
                </h2>
                <p className="text-[11px] text-amber-200/80">
                  আজ নির্ধারিত সময়ের নিচের ওষুধগুলো এখনো &quot;Taken&quot; মার্ক করা হয়নি — এখান থেকেই সরাসরি কনফার্ম করুন:
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
            {caregiverAlerts.map((item) => (
              <div
                key={item.med.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950/70 border border-amber-500/25"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-extrabold text-white truncate">{item.ownerName}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                      {item.relationship}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 truncate">
                    <strong className="text-cyan-300">{item.med.medicineName}</strong> ({item.med.dosage}) &bull; {item.med.timing} ({item.med.timeString})
                  </p>
                </div>
                <button
                  onClick={() => handleQuickMarkTaken(item.med.id, item.med.medicineName, item.ownerName)}
                  disabled={markingMedId === item.med.id}
                  className="px-3 py-2 rounded-xl text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all active:scale-95 cursor-pointer shrink-0 disabled:opacity-50 flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{markingMedId === item.med.id ? '...' : 'নিয়েছেন'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Profile Indicator */}
      <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-300">
          <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>
            বর্তমানে ড্যাশবোর্ড, পিল-বক্স, ভাইটাল ও ডাক্তার বুকিং চলছে:{' '}
            <strong className="text-white">
              {activeProfile ? `${activeProfile.name} (${activeProfile.relationship})` : `${user?.name || 'আপনার'} (নিজস্ব প্রোফাইল)`}
            </strong>
          </span>
        </div>
        <Link
          href="/dashboard"
          prefetch={true}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-slate-950 border border-cyan-500/30 transition-all active:scale-95 cursor-pointer self-start sm:self-auto"
        >
          <span>ড্যাশবোর্ডে যান</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Profiles Grid: Primary User + All Family Members */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">পরিবারের প্রোফাইল লোড হচ্ছে...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* Primary User Self Card */}
          <div
            className={`p-6 rounded-3xl glass-card border transition-all flex flex-col justify-between gap-4 ${
              !activeProfile
                ? 'border-emerald-400/60 bg-emerald-950/20 shadow-lg shadow-emerald-500/10'
                : 'border-white/10 bg-slate-900/50 hover:border-white/20'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-500 text-slate-950 font-black text-lg flex items-center justify-center shadow-md shrink-0">
                    {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-extrabold text-white">{user?.name || 'Primary User'}</h3>
                      {!activeProfile && (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500 text-slate-950">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-emerald-400 font-semibold block">
                      নিজস্ব মূল একাউন্ট (Primary Guardian)
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Health Snapshot */}
              <div className="grid grid-cols-2 gap-2.5 text-xs bg-white/[0.03] p-3.5 rounded-2xl border border-white/5">
                <div>
                  <span className="text-[10px] text-slate-400 block">সর্বশেষ BP / Glucose</span>
                  <strong className="text-slate-100">
                    {selfStats?.latestBp || selfStats?.latestGlucose || 'রেকর্ড নেই'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">দৈনিক ওষুধ</span>
                  <strong className="text-emerald-400">
                    {selfStats ? `${selfStats.takenTodayCount}/${selfStats.activeMedications} নেওয়া` : '0/0'}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">মেডিকেল ভল্ট</span>
                  <strong className="text-cyan-300">{selfStats?.documentsCount ?? 0} ফাইল</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">অ্যাপয়েন্টমেন্ট / Rx</span>
                  <strong className="text-slate-200">
                    {selfStats?.appointmentsCount ?? 0} / {selfStats?.prescriptionsCount ?? 0}
                  </strong>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center gap-2">
              <button
                onClick={() => handleSelectProfile(null, '/dashboard')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                  !activeProfile
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'bg-white/10 text-white hover:bg-emerald-500 hover:text-slate-950'
                }`}
              >
                <HeartPulse className="w-3.5 h-3.5" />
                <span>{!activeProfile ? 'ড্যাশবোর্ডে যান' : 'এই প্রোফাইলে সুইচ করুন'}</span>
              </button>
            </div>
          </div>

          {/* Family Member Cards */}
          {members.map((member) => {
            const style = getAvatarColorStyle(member.avatarColor);
            const isActive = activeProfile?.id === member.id;
            const stats = member.stats;
            return (
              <div
                key={member.id}
                className={`p-6 rounded-3xl glass-card border transition-all flex flex-col justify-between gap-4 ${
                  isActive
                    ? `${style.ring} bg-slate-900/80 shadow-xl`
                    : 'border-white/10 bg-slate-900/50 hover:border-cyan-500/30'
                }`}
              >
                <div className="space-y-3.5">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${style.bg} text-slate-950 font-black text-lg flex items-center justify-center shadow-md shrink-0`}
                      >
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-extrabold text-white truncate">{member.name}</h3>
                          {isActive && (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-cyan-400 text-slate-950">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${style.badge}`}>
                            {member.relationship}
                          </span>
                          {member.age !== null && member.age !== undefined && (
                            <span className="text-[11px] text-slate-400">{member.age} বছর</span>
                          )}
                          {member.bloodGroup && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 inline-flex items-center gap-0.5">
                              <Droplets className="w-2.5 h-2.5" />
                              {member.bloodGroup}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditModal(member)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-all active:scale-90 cursor-pointer"
                        title="Edit profile"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteMember(member)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-all active:scale-90 cursor-pointer"
                        title="Delete profile"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Allergies & Chronic Conditions Badges */}
                  {(member.allergies || member.chronicConditions || member.phone) && (
                    <div className="space-y-1.5 text-[11px]">
                      {member.chronicConditions && (
                        <div className="flex items-start gap-1.5 text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 rounded-xl">
                          <HeartPulse className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>দীর্ঘমেয়াদী রোগ: {member.chronicConditions}</span>
                        </div>
                      )}
                      {member.allergies && (
                        <div className="flex items-start gap-1.5 text-rose-300 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 rounded-xl">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>অ্যালার্জি: {member.allergies}</span>
                        </div>
                      )}
                      {member.phone && (
                        <div className="flex items-center gap-1.5 text-slate-400 px-1">
                          <Phone className="w-3 h-3" />
                          <span>{member.phone}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Stats */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs bg-white/[0.03] p-3.5 rounded-2xl border border-white/5">
                    <div>
                      <span className="text-[10px] text-slate-400 block">সর্বশেষ BP / Glucose</span>
                      <strong className="text-slate-100">
                        {stats?.latestBp || stats?.latestGlucose || 'রেকর্ড নেই'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">দৈনিক ওষুধ</span>
                      <strong
                        className={
                          stats && stats.overdueMedications.length > 0 ? 'text-amber-400' : 'text-emerald-400'
                        }
                      >
                        {stats ? `${stats.takenTodayCount}/${stats.activeMedications} নেওয়া` : '0/0'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">মেডিকেল ভল্ট</span>
                      <strong className="text-cyan-300">{stats?.documentsCount ?? 0} ফাইল</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">অ্যাপয়েন্টমেন্ট / Rx</span>
                      <strong className="text-slate-200">
                        {stats?.appointmentsCount ?? 0} / {stats?.prescriptionsCount ?? 0}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <button
                    onClick={() => handleSelectProfile(member, '/dashboard')}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-md shadow-cyan-500/15 transition-all active:scale-95 cursor-pointer"
                  >
                    <HeartPulse className="w-3.5 h-3.5" />
                    <span>প্রোফাইল সুইচ ও ড্যাশবোর্ড</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => handleSelectProfile(member, '/routine')}
                      className="flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 border border-white/10 transition-all active:scale-95 cursor-pointer"
                    >
                      <Pill className="w-3 h-3" />
                      <span>Pill-Box</span>
                    </button>
                    <button
                      onClick={() => handleSelectProfile(member, '/doctors')}
                      className="flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 border border-white/10 transition-all active:scale-95 cursor-pointer"
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>Doctor</span>
                    </button>
                    <button
                      onClick={() => handleSelectProfile(member, '/prescriptions')}
                      className="flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-teal-500/20 text-slate-300 hover:text-teal-300 border border-white/10 transition-all active:scale-95 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Rx Vault</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Empty Add Card */}
          <button
            onClick={openCreateModal}
            className="p-6 rounded-3xl border-2 border-dashed border-cyan-500/30 hover:border-cyan-400/70 bg-cyan-950/10 hover:bg-cyan-950/20 transition-all flex flex-col items-center justify-center text-center gap-3 min-h-[260px] cursor-pointer active:scale-98 group"
          >
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">নতুন ফ্যামিলি মেম্বার যোগ করুন</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-[220px]">
                মা, বাবা, সন্তান বা পরিবারের অন্য কারো আলাদা প্রোফাইল তৈরি করুন
              </p>
            </div>
          </button>
        </div>
      )}

      {/* Add / Edit Family Member Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-[#09152b] border border-cyan-500/30 shadow-2xl overflow-hidden my-6">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-900/60">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  {editing ? 'ফ্যামিলি মেম্বার প্রোফাইল এডিট করুন' : 'নতুন ফ্যামিলি মেম্বার যোগ করুন'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  এই প্রোফাইলের জন্য আলাদা ড্যাশবোর্ড, পিল-বক্স ও ডাক্তার বুকিং সংরক্ষিত থাকবে।
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    পূর্ণ নাম (Full Name) *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="যেমন: সেলিনা বেগম"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    সম্পর্ক (Relationship) *
                  </label>
                  <select
                    value={form.relationship}
                    onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                  >
                    {FAMILY_RELATIONSHIPS.map((rel) => (
                      <option key={rel.value} value={rel.value}>
                        {rel.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">বয়স (Age)</label>
                  <input
                    type="number"
                    min="0"
                    max="130"
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                    placeholder="58"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">লিঙ্গ (Gender)</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                  >
                    <option value="Female">Female (মহিলা)</option>
                    <option value="Male">Male (পুরুষ)</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">রক্তের গ্রুপ</label>
                  <select
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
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
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  ফোন নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+880 17XX-XXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  দীর্ঘমেয়াদী রোগ / কন্ডিশন (Chronic Conditions)
                </label>
                <input
                  type="text"
                  value={form.chronicConditions}
                  onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })}
                  placeholder="যেমন: উচ্চ রক্তচাপ (Hypertension), ডায়াবেটিস টাইপ-২"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  ওষুধ বা খাবারের অ্যালার্জি (Allergies)
                </label>
                <input
                  type="text"
                  value={form.allergies}
                  onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                  placeholder="যেমন: Penicillin, Sulfa drugs"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">প্রোফাইল কালার থিম</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(AVATAR_COLOR_STYLES).map(([key, style]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setForm({ ...form, avatarColor: key })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        form.avatarColor === key
                          ? 'border-white text-white bg-white/15 scale-105'
                          : 'border-white/10 text-slate-400 bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className={`inline-block w-2.5 h-2.5 rounded-full bg-gradient-to-tr ${style.bg} mr-1.5`} />
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 hover:brightness-110 shadow-lg shadow-cyan-500/20 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে...' : editing ? 'আপডেট করুন' : 'প্রোফাইল তৈরি করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
