'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Pill,
  Clock,
  CheckCircle2,
  Bell,
  Plus,
  AlertCircle,
  Calendar,
  Utensils,
  Sparkles,
  Trash2,
  HelpCircle,
  Info,
  ArrowRight,
  HeartPulse,
  FileText,
  Users,
} from 'lucide-react';
import { ActiveFamilyProfile, MedicationScheduleData } from '@/lib/types';
import {
  appendFamilyQueryParam,
  FAMILY_PROFILE_CHANGE_EVENT,
  getActiveFamilyProfile,
} from '@/lib/family-profile';

export default function PillBox() {
  const [medications, setMedications] = useState<MedicationScheduleData[]>([]);
  const [activeProfile, setActiveProfile] = useState<ActiveFamilyProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [notificationStatus, setNotificationStatus] = useState<string>('default');
  const [alertMessage, setAlertMessage] = useState<string>('');
  const [hasPrescriptions, setHasPrescriptions] = useState<boolean>(false);

  // Form states
  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [color, setColor] = useState('emerald');
  const [timing, setTiming] = useState('MORNING');
  const [timeString, setTimeString] = useState('08:00 AM');
  const [withFood, setWithFood] = useState(true);
  const [daysRemaining, setDaysRemaining] = useState('7');

  const fetchMedications = async (showLoading = true, profileId?: string | null) => {
    const resolvedId = profileId !== undefined ? profileId : activeProfile?.id || null;
    const cacheKey = `aura_cached_routine_${resolvedId || 'SELF'}`;
    try {
      if (showLoading && !sessionStorage.getItem(cacheKey)) {
        setLoading(true);
      }
      const res = await fetch(appendFamilyQueryParam('/api/routine', resolvedId));
      const data = await res.json();
      if (data.medications) {
        setMedications(data.medications);
        sessionStorage.setItem(cacheKey, JSON.stringify(data.medications));
      }
    } catch (err) {
      console.error('Fetch medications error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const syncProfileData = () => {
      const prof = getActiveFamilyProfile();
      setActiveProfile(prof);
      const cacheKey = `aura_cached_routine_${prof?.id || 'SELF'}`;
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        try {
          setMedications(JSON.parse(cached));
          setLoading(false);
        } catch (e) {}
      } else {
        setMedications([]);
      }

      fetchMedications(false, prof?.id || null);

      fetch(appendFamilyQueryParam('/api/prescriptions', prof?.id || null))
        .then((res) => res.json())
        .then((data) => {
          setHasPrescriptions(Boolean(data.prescriptions && data.prescriptions.length > 0));
        })
        .catch(() => {});
    };

    syncProfileData();
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationStatus(Notification.permission);
    }

    window.addEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncProfileData);
    return () => window.removeEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncProfileData);
  }, []);

  const requestNotificationPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await Notification.requestPermission();
      setNotificationStatus(perm);
      if (perm === 'granted') {
        new Notification('AuraHealth Reminders Active', {
          body: 'You will now receive timely medication pill alerts.',
          icon: '/favicon.ico',
        });
      }
    }
  };

  const handleMarkTaken = async (id: string, name: string) => {
    try {
      const res = await fetch('/api/routine', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'TAKEN' }),
      });

      if (res.ok) {
        setAlertMessage(`Dose confirmed for ${name}! Great job adhering to your routine.`);
        setTimeout(() => setAlertMessage(''), 4000);

        // Sound alert simulation (Web Audio API beep)
        if (typeof window !== 'undefined') {
          try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5 note
            gain.gain.setValueAtTime(0.1, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.3);
          } catch (e) {}
        }

        fetchMedications();
      }
    } catch (err) {
      console.error('Error marking medication as taken:', err);
    }
  };

  const handleDeleteMedication = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove "${name}" from your routine?`)) return;
    try {
      const res = await fetch(`/api/routine?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setAlertMessage(`Removed "${name}" from routine.`);
        setTimeout(() => setAlertMessage(''), 3000);
        fetchMedications();
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const applyPreset = (
    name: string,
    dose: string,
    time: string,
    timeStr: string,
    food: boolean,
    cardColor: string,
    duration: string = '14'
  ) => {
    setMedicineName(name);
    setDosage(dose);
    setTiming(time);
    setTimeString(timeStr);
    setWithFood(food);
    setColor(cardColor);
    setDaysRemaining(duration);
    setModalOpen(true);
  };

  const handleAddMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/routine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medicineName,
          dosage,
          color,
          timing,
          timeString,
          withFood,
          daysRemaining,
          familyMemberId: activeProfile?.id || null,
        }),
      });

      if (res.ok) {
        setModalOpen(false);
        setMedicineName('');
        setDosage('');
        fetchMedications(false, activeProfile?.id || null);
      }
    } catch (err) {
      console.error('Add medication error:', err);
    }
  };

  const getColorClasses = (colorName: string) => {
    switch (colorName) {
      case 'cyan':
        return 'border-cyan-500/40 bg-cyan-950/20 text-cyan-400';
      case 'amber':
        return 'border-amber-500/40 bg-amber-950/20 text-amber-400';
      case 'rose':
        return 'border-rose-500/40 bg-rose-950/20 text-rose-400';
      case 'indigo':
        return 'border-indigo-500/40 bg-indigo-950/20 text-indigo-400';
      default:
        return 'border-emerald-500/40 bg-emerald-950/20 text-emerald-400';
    }
  };

  return (
    <div className="glass-card rounded-3xl p-6 sm:p-8 border border-white/10 dark:border-white/10 light:border-slate-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Pill className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white light:text-slate-900">
              Medication Pill-Box Routine (দৈনন্দিন ঔষধের সময়সূচী)
            </h2>
            {activeProfile && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                {activeProfile.name} ({activeProfile.relationship})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            কালার-কোডেড কার্ড UI ও সময়মতো ঔষধ খাওয়ার অ্যালার্ট সিস্টেম (Module C).
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/family"
            prefetch={true}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-teal-500/10 text-teal-300 border border-teal-500/25 hover:bg-teal-500/20 transition-all active:scale-95 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Switch Profile</span>
          </Link>
          {notificationStatus !== 'granted' && (
            <button
              onClick={requestNotificationPermission}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 hover:bg-cyan-500/20 transition-all"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Enable Alerts</span>
            </button>
          )}

          {hasPrescriptions && (
            <Link
              href="/prescriptions"
              prefetch={true}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all active:scale-95 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Prescriptions Vault</span>
            </Link>
          )}

          <button
            onClick={() => {
              setMedicineName('');
              setDosage('');
              setTiming('MORNING');
              setTimeString('08:00 AM');
              setWithFood(true);
              setDaysRemaining('7');
              setColor('emerald');
              setModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Schedule</span>
          </button>
        </div>
      </div>

      {alertMessage && (
        <div className="p-3 mb-6 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2 animate-fadeIn">
          <Sparkles className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{alertMessage}</span>
        </div>
      )}

      {/* Pill-Box Drawer Cards Grid */}
      {medications.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {medications.map((med) => {
            const colorClass = getColorClasses(med.color);
            return (
              <div
                key={med.id}
                className={`p-5 rounded-2xl border transition-all hover:scale-[1.01] glass-card ${colorClass} flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-white/10">
                        <Pill className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white light:text-slate-900">
                          {med.medicineName}
                        </h4>
                        <span className="text-xs text-slate-300 font-medium">
                          {med.dosage}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-white/10">
                        {med.timing}
                      </span>
                      <button
                        onClick={() => handleDeleteMedication(med.id, med.medicineName)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Remove from routine"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-300 mb-5">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>সময়: <strong className="text-white">{med.timeString}</strong></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Utensils className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>নিয়ম: {med.withFood ? 'With/After Food (খাবার পর)' : 'Empty Stomach (খাবার আগে)'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>মেয়াদ বাকি: <strong>{med.daysRemaining} Days</strong></span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleMarkTaken(med.id, med.medicineName)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-emerald-500 hover:text-slate-950 text-white transition-all shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark as Taken Today (ঔষধ খেয়েছি)</span>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        /* Explanatory Empty State & Starter for New Patients */
        <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/50 border border-white/10 space-y-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 shrink-0">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20">
                New Patient Guide • নতুন পেশেন্ট গাইড
              </span>
              <h3 className="text-lg font-bold text-white mt-1">
                আপনার পিল-বক্সে এখনো কোনো ঔষধের রুটিন যুক্ত করা নেই
              </h3>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                একজন নতুন রোগী হিসেবে আপনার জন্য এই পিল-বক্স ফিচারটি ২টি উপায়ে অত্যন্ত কার্যকরভাবে কাজ করে:
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pathway 1 */}
            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold">
                  ১
                </span>
                <h4 className="text-xs font-bold text-white">
                  প্রাত্যহিক নিজস্ব ঔষধ বা ভিটামিন (Self Daily Routine)
                </h4>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                ডাক্তারের পরামর্শ ছাড়া বা আগে থেকেই যদি আপনি প্রতিদিন কোনো মাল্টিভিটামিন (Vitamin C/D), ক্যালসিয়াম, ওমেগা-৩ কিংবা ডায়াবেটিস বা প্রেশারের ঔষধ খেয়ে থাকেন, তবে উপরের <strong>&ldquo;+ Add Schedule&rdquo;</strong> বাটনে ক্লিক করে এখনই নিজের ঔষধের নাম ও সময় সেট করে অ্যালার্ট পেতে পারেন।
              </p>
            </div>

            {/* Pathway 2 */}
            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-xs font-bold">
                  ২
                </span>
                <h4 className="text-xs font-bold text-white">
                  ডাক্তার দেখানোর পর (Post-Doctor Consultation)
                </h4>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                যখন আপনি AuraHealth-এর কোনো ডাক্তারের কাছে অ্যাপয়েন্টমেন্ট নিয়ে ভিডিও কলে কথা বলবেন, ডাক্তার কনসালটেশন শেষে আপনার জন্য একটি ডিজিটাল <strong>ই-প্রেসক্রিপশন</strong> দেবেন। প্রেসক্রিপশন থেকে ১-ক্লিকেই সকল ঔষধ আপনার পিল-বক্সে স্বয়ংক্রিয়ভাবে কার্ড আকারে যুক্ত হয়ে যাবে।
              </p>
            </div>
          </div>

          {/* Quick Starter Presets */}
          <div className="pt-2 border-t border-white/5">
            <span className="text-[11px] font-bold text-slate-300 block mb-3">
              ⚡ দ্রুত নমুনা ঔষধ যোগ করে ফিচারটি টেস্ট করুন (১-ক্লিক ট্রায়াল):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() =>
                  applyPreset(
                    'Tab. Vitamin C / Ceevit',
                    '500mg (১টি চিবিয়ে খাওয়ার বড়ি)',
                    'MORNING',
                    '09:00 AM',
                    true,
                    'amber',
                    '30'
                  )
                }
                className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-left transition-all group"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-amber-400">💊 ভিটামিন সাপ্লিমেন্ট</span>
                  <ArrowRight className="w-3.5 h-3.5 text-amber-400 opacity-60 group-hover:translate-x-1 transition-transform" />
                </div>
                <span className="text-[10px] text-slate-400 block">
                  Vitamin C • সকাল ৯:০০ টা • খাবার পর
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  applyPreset(
                    'Tab. Metformin / Daily Care',
                    '500mg (১টি ট্যাবলেট)',
                    'NIGHT',
                    '09:30 PM',
                    true,
                    'indigo',
                    '14'
                  )
                }
                className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 text-left transition-all group"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-indigo-400">🩸 ডায়াবেটিস / প্রেশার</span>
                  <ArrowRight className="w-3.5 h-3.5 text-indigo-400 opacity-60 group-hover:translate-x-1 transition-transform" />
                </div>
                <span className="text-[10px] text-slate-400 block">
                  Metformin • রাত ৯:৩০ টা • খাবার পর
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  applyPreset(
                    'Cap. Omeprazole / Seclo',
                    '20mg (১টি ক্যাপসুল)',
                    'MORNING',
                    '07:30 AM',
                    false,
                    'cyan',
                    '14'
                  )
                }
                className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 hover:bg-cyan-500/20 text-left transition-all group"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-cyan-400">🍵 গ্যাস্ট্রিকের ক্যাপসুল</span>
                  <ArrowRight className="w-3.5 h-3.5 text-cyan-400 opacity-60 group-hover:translate-x-1 transition-transform" />
                </div>
                <span className="text-[10px] text-slate-400 block">
                  Omeprazole • সকাল ৭:৩০ টা • খাবার আগে
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Medication Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-2xl glass-card border border-white/15 bg-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">ঔষধের শিডিউল যোগ করুন</h3>
            <p className="text-xs text-slate-400 mb-4">
              ঔষধের নাম, ডোজ, খাওয়ার সময় ও কালার কোড নির্ধারণ করুন।
            </p>

            <form onSubmit={handleAddMedication} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  ঔষধের নাম ও ব্র্যান্ড (Medicine Name)
                </label>
                <input
                  type="text"
                  value={medicineName}
                  onChange={(e) => setMedicineName(e.target.value)}
                  placeholder="যেমন: Tab. Napa Extra / Vitamin D"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    ডোজ (Dosage)
                  </label>
                  <input
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="যেমন: 500mg, 1 tablet"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    কার্ড থিম কালার
                  </label>
                  <select
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="emerald">Emerald Neon (সবুজ)</option>
                    <option value="cyan">Cyan Glow (নীল)</option>
                    <option value="amber">Amber Warmth (হলুদ/কমলা)</option>
                    <option value="rose">Rose Red (গোলাপী/লাল)</option>
                    <option value="indigo">Indigo Violet (বেগুনী)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    খাওয়ার সময় (Slot)
                  </label>
                  <select
                    value={timing}
                    onChange={(e) => setTiming(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="MORNING">Morning (সকাল)</option>
                    <option value="NOON">Noon (দুপুর)</option>
                    <option value="EVENING">Evening (সন্ধ্যা)</option>
                    <option value="NIGHT">Night (রাত)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    অ্যালার্টের সময়
                  </label>
                  <input
                    type="text"
                    value={timeString}
                    onChange={(e) => setTimeString(e.target.value)}
                    placeholder="08:00 AM"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    খাওয়ার নিয়ম
                  </label>
                  <select
                    value={withFood ? 'yes' : 'no'}
                    onChange={(e) => setWithFood(e.target.value === 'yes')}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="yes">খাবার পর (After Food)</option>
                    <option value="no">খাবার আগে / খালি পেটে (Empty Stomach)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    কোর্সের মেয়াদ (দিন)
                  </label>
                  <input
                    type="number"
                    value={daysRemaining}
                    onChange={(e) => setDaysRemaining(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                    min="1"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20"
                >
                  শিডিউল সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
