'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Activity,
  Microscope,
  Home,
  FileText,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Calendar,
  MapPin,
  Phone,
  User,
  ShieldCheck,
  Plus,
  Trash2,
  Sparkles,
  ArrowRight,
  ExternalLink,
  Info,
  ChevronRight,
  HeartPulse,
  Share2,
  RefreshCw,
  X,
  Droplet,
} from 'lucide-react';
import { LabTestItem, DiagnosticBookingData, AiLabReportData, AnalyzedParameterItem, UserSession } from '@/lib/types';
import BackButton from '@/components/BackButton';

// Pre-configured real clinical test scenarios for 1-click test simulation
const SAMPLE_PRESETS = [
  {
    title: '🩸 রক্তস্বল্পতা ও ইনফেকশন (CBC Anemia)',
    desc: 'হিমোগ্লোবিন ও প্লাটিলেটের তারতম্য',
    category: 'Hematology',
    values: {
      hemoglobin: 9.4,
      platelet: 110000,
    },
  },
  {
    title: '🫘 কিডনি ফাংশন ও ইউরিক এসিড (Kidney Renal)',
    desc: 'সিরাম ক্রিয়েটিনিন ও ইউরিক এসিড উচ্চ',
    category: 'Kidney',
    values: {
      creatinine: 1.6,
      uric_acid: 8.4,
    },
  },
  {
    title: '🫀 ডায়াবেটিস ও কোলেস্টেরল (Metabolic Panel)',
    desc: 'HbA1c এবং অতিরিক্ত খারাপ চর্বি',
    category: 'Diabetes & Lipid',
    values: {
      hba1c: 7.6,
      cholesterol: 245,
      fbs: 8.1,
    },
  },
  {
    title: '🧪 লিভার প্রদাহ ও এনজাইম (Liver SGPT)',
    desc: 'ফ্যাটি লিভার ও SGPT এনজাইম বৃদ্ধি',
    category: 'Liver',
    values: {
      sgpt: 72,
    },
  },
];

export default function DiagnosticsPage() {
  const [activeTab, setActiveTab] = useState<'ai-explainer' | 'home-collection'>('ai-explainer');
  const [user, setUser] = useState<UserSession | null>(null);

  // AI Explainer State
  const [reportTitle, setReportTitle] = useState('Comprehensive Health Panel Report');
  const [inputHb, setInputHb] = useState('9.4');
  const [inputPlatelet, setInputPlatelet] = useState('110000');
  const [inputCreatinine, setInputCreatinine] = useState('1.1');
  const [inputSgpt, setInputSgpt] = useState('32');
  const [inputHba1c, setInputHba1c] = useState('5.4');
  const [inputCholesterol, setInputCholesterol] = useState('185');
  const [inputUricAcid, setInputUricAcid] = useState('5.2');
  const [inputFbs, setInputFbs] = useState('5.1');

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const [previousAnalyses, setPreviousAnalyses] = useState<any[]>([]);
  const [vaultSyncSuccess, setVaultSyncSuccess] = useState(false);

  // Home Collection State
  const [tests, setTests] = useState<LabTestItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTests, setSelectedTests] = useState<LabTestItem[]>([]);
  const [bookings, setBookings] = useState<DiagnosticBookingData[]>([]);
  const [loadingTests, setLoadingTests] = useState(true);

  // Booking Form Modal State
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [address, setAddress] = useState('');
  const [preferredDate, setPreferredDate] = useState(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );
  const [timeSlot, setTimeSlot] = useState('07:30 AM - 09:00 AM (সকাল খালি পেট)');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH_ON_COLLECTION' | 'BKASH'>('CASH_ON_COLLECTION');
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<string | null>(null);

  useEffect(() => {
    // 0ms instant hydration from cache
    const cachedUser = sessionStorage.getItem('aura_cached_user');
    const cachedTests = sessionStorage.getItem('aura_cached_lab_tests');
    const cachedBookings = sessionStorage.getItem('aura_cached_lab_bookings');
    const cachedAnalyses = sessionStorage.getItem('aura_cached_lab_analyses');

    if (cachedUser) {
      try {
        const u = JSON.parse(cachedUser);
        setUser(u);
        setPatientName(u.name || '');
        setPatientPhone(u.phone || '01727409863');
      } catch (e) {}
    }

    if (cachedTests) {
      try {
        setTests(JSON.parse(cachedTests));
        setLoadingTests(false);
      } catch (e) {}
    }

    if (cachedBookings) {
      try {
        setBookings(JSON.parse(cachedBookings));
      } catch (e) {}
    }

    if (cachedAnalyses) {
      try {
        const parsed = JSON.parse(cachedAnalyses);
        setPreviousAnalyses(parsed);
        if (parsed.length > 0) {
          const latest = parsed[0];
          setAnalysisResult({
            ...latest,
            analyzedParameters: JSON.parse(latest.analyzedParametersJson || '[]'),
            questionsForDoctor: JSON.parse(latest.questionsForDoctorBn || '[]'),
          });
        }
      } catch (e) {}
    }

    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          if (!patientName) setPatientName(data.user.name || '');
          if (!patientPhone && data.user.phone) setPatientPhone(data.user.phone);
        }
      })
      .catch(() => {});

    // Fetch tests catalog silently in background
    fetch('/api/diagnostics/tests')
      .then((res) => res.json())
      .then((data) => {
        if (data.tests) {
          setTests(data.tests);
          sessionStorage.setItem('aura_cached_lab_tests', JSON.stringify(data.tests));
        }
      })
      .catch((err) => console.error('Error fetching tests:', err))
      .finally(() => setLoadingTests(false));

    // Fetch previous bookings silently in background
    fetch('/api/diagnostics/bookings')
      .then((res) => res.json())
      .then((data) => {
        if (data.bookings) {
          setBookings(data.bookings);
          sessionStorage.setItem('aura_cached_lab_bookings', JSON.stringify(data.bookings));
        }
      })
      .catch(() => {});

    // Fetch previous analyses silently in background
    fetch('/api/diagnostics/ai-explain')
      .then((res) => res.json())
      .then((data) => {
        if (data.analyses && data.analyses.length > 0) {
          setPreviousAnalyses(data.analyses);
          sessionStorage.setItem('aura_cached_lab_analyses', JSON.stringify(data.analyses));
          if (!analysisResult) {
            try {
              const latest = data.analyses[0];
              setAnalysisResult({
                ...latest,
                analyzedParameters: JSON.parse(latest.analyzedParametersJson || '[]'),
                questionsForDoctor: JSON.parse(latest.questionsForDoctorBn || '[]'),
              });
            } catch (e) {}
          }
        } else if (!cachedAnalyses) {
          handleRunAnalysis();
        }
      })
      .catch(() => {});
  }, []);

  // Run AI Lab Report Explanation
  const handleRunAnalysis = async (customParams?: any, title?: string) => {
    setAnalyzing(true);
    setVaultSyncSuccess(false);

    const paramsPayload = customParams || {
      hemoglobin: parseFloat(inputHb),
      platelet: parseFloat(inputPlatelet),
      creatinine: parseFloat(inputCreatinine),
      sgpt: parseFloat(inputSgpt),
      hba1c: parseFloat(inputHba1c),
      cholesterol: parseFloat(inputCholesterol),
      uric_acid: parseFloat(inputUricAcid),
      fbs: parseFloat(inputFbs),
    };

    try {
      const res = await fetch('/api/diagnostics/ai-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportTitle: title || reportTitle,
          parameters: paramsPayload,
          autoSaveToVault: true,
        }),
      });

      const data = await res.json();
      if (data.success && data.analysis) {
        setAnalysisResult(data.analysis);
        setVaultSyncSuccess(true);
        // Refresh previous list
        fetch('/api/diagnostics/ai-explain')
          .then((r) => r.json())
          .then((d) => {
            if (d.analyses) setPreviousAnalyses(d.analyses);
          })
          .catch(() => {});
      } else {
        alert(data.error || 'Failed to explain report');
      }
    } catch (err) {
      console.error('Analysis error:', err);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleApplyPreset = (preset: typeof SAMPLE_PRESETS[0]) => {
    setReportTitle(preset.title);
    if (preset.values.hemoglobin !== undefined) setInputHb(String(preset.values.hemoglobin));
    if (preset.values.platelet !== undefined) setInputPlatelet(String(preset.values.platelet));
    if (preset.values.creatinine !== undefined) setInputCreatinine(String(preset.values.creatinine));
    if (preset.values.sgpt !== undefined) setInputSgpt(String(preset.values.sgpt));
    if (preset.values.hba1c !== undefined) setInputHba1c(String(preset.values.hba1c));
    if (preset.values.cholesterol !== undefined) setInputCholesterol(String(preset.values.cholesterol));
    if (preset.values.uric_acid !== undefined) setInputUricAcid(String(preset.values.uric_acid));
    if (preset.values.fbs !== undefined) setInputFbs(String(preset.values.fbs));

    handleRunAnalysis(preset.values, preset.title);
  };

  // Toggle test in Home Collection cart
  const toggleSelectTest = (test: LabTestItem) => {
    setSelectedTests((prev) => {
      const exists = prev.some((t) => t.id === test.id);
      if (exists) {
        return prev.filter((t) => t.id !== test.id);
      } else {
        return [...prev, test];
      }
    });
  };

  // Submit Home Collection Booking
  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTests.length === 0) {
      alert('অনুগ্রহ করে অন্তত একটি ল্যাব টেস্ট নির্বাচন করুন।');
      return;
    }
    if (!address.trim()) {
      alert('অনুগ্রহ করে আপনার সঠিক ঠিকানা প্রদান করুন।');
      return;
    }

    setSubmittingBooking(true);
    setBookingFeedback(null);

    try {
      const res = await fetch('/api/diagnostics/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName,
          patientPhone,
          address,
          preferredDate,
          timeSlot,
          tests: selectedTests,
          notes,
          paymentMethod,
        }),
      });

      const data = await res.json();
      if (data.success && data.booking) {
        setBookingFeedback(data.message);
        setBookings((prev) => [data.booking, ...prev]);
        setSelectedTests([]);
        setShowBookingModal(false);
      } else {
        alert(data.error || 'বুকিং সম্পন্ন করা সম্ভব হয়নি।');
      }
    } catch (err) {
      console.error('Booking submission error:', err);
      alert('নেটওয়ার্ক সমস্যার কারণে বুকিং সম্পন্ন করা যায়নি।');
    } finally {
      setSubmittingBooking(false);
    }
  };

  // Simulate updating status (e.g. from technician arriving -> sample collected -> completed & in vault)
  const handleUpdateBookingStatus = async (bookingId: string, nextStatus: string) => {
    try {
      const res = await fetch('/api/diagnostics/bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success && data.booking) {
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? data.booking : b))
        );
      }
    } catch (err) {
      console.error('Update booking status error:', err);
    }
  };

  // Filtered test catalog
  const filteredTests = tests.filter((t) => {
    const matchCategory = selectedCategory === 'ALL' || t.category === selectedCategory;
    const matchQuery =
      !searchQuery ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.categoryBn && t.categoryBn.includes(searchQuery)) ||
      (t.descriptionBn && t.descriptionBn.includes(searchQuery));
    return matchCategory && matchQuery;
  });

  const cartTotal = selectedTests.reduce((acc, t) => acc + t.price, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 p-6 sm:p-8 rounded-3xl glass-card border border-teal-500/30 bg-gradient-to-r from-slate-900/95 via-slate-900/90 to-teal-950/40 relative overflow-hidden">
        <div className="relative z-10 space-y-2 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-teal-500/20 text-teal-400 border border-teal-500/30">
              Diagnostic Intelligence & Care Grid
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
              24/7 Verified Labs Connected
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            ডায়াগনস্টিক ও ল্যাব রিপোর্ট অ্যানালাইজার
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            ল্যাব টেকনিশিয়ান রোগীর বাসায় গিয়ে রক্তের স্যাম্পল সংগ্রহ করবে এবং রিপোর্ট স্বয়ংক্রিয়ভাবে মেডিকেল ভল্টে যুক্ত হবে। রোগীরা টেস্টের জটিল মেডিকেল টার্ম সহজে বুঝতে AI রিপোর্ট অনুবাদকের মাধ্যমে বাংলায় সুস্পষ্ট ব্যাখ্যা ও খাবারের পরামর্শ পাবেন।
          </p>
        </div>

        {/* Quick Hotline Badge */}
        <div className="shrink-0 flex flex-col gap-2 relative z-10">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
              <Microscope className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">ল্যাব হেল্পলাইন</span>
              <span className="text-sm font-bold text-white font-mono">০১৭৮৮-১২৩৪৫৬</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-xl">
        <button
          onClick={() => setActiveTab('ai-explainer')}
          className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
            activeTab === 'ai-explainer'
              ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 shadow-lg shadow-teal-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Microscope className="w-4 h-4" />
          <span>🔬 সহজ বাংলায় AI ল্যাব রিপোর্ট অনুবাদক (Lab Report Explainer)</span>
        </button>

        <button
          onClick={() => setActiveTab('home-collection')}
          className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
            activeTab === 'home-collection'
              ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 shadow-lg shadow-teal-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>🏠 হোম স্যাম্পল কালেকশন বুকিং (Home Lab Test Collection)</span>
          {selectedTests.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white animate-pulse">
              {selectedTests.length}
            </span>
          )}
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TAB 1: AI LAB REPORT EXPLAINER                                */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'ai-explainer' && (
        <div className="space-y-6">
          {/* Quick Real Test Presets */}
          <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/70 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>১-ক্লিকে টেস্ট রিপোর্ট সিমুলেট করুন (বাস্তবসম্মত মেডিকেল ডাটা)</span>
                </h3>
                <p className="text-xs text-slate-400">
                  নিচের যেকোনো পরিচিত রোগীর টেস্টে ক্লিক করে সহজে বাংলায় অনুবাদ ও চিকিৎসকের পরামর্শ পর্যবেক্ষণ করুন:
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {SAMPLE_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => handleApplyPreset(preset)}
                  className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-teal-500/10 border border-white/10 hover:border-teal-500/30 text-left transition-all active:scale-95 group cursor-pointer"
                >
                  <span className="text-xs font-bold text-white group-hover:text-teal-400 transition-colors block">
                    {preset.title}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    {preset.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Report Values Input Grid */}
          <div className="p-6 sm:p-7 rounded-3xl glass-card border border-white/10 bg-slate-900/60 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-teal-400" />
                  <span>আপনার রিপোর্টের মান ইনপুট দিন (Lab Parameters Entry)</span>
                </h2>
                <p className="text-xs text-slate-400">
                  আপনার ল্যাব রিপোর্ট থেকে প্রাপ্ত নম্বরগুলো টাইপ করুন অথবা উপরের যেকোনো সিমুলেশন বেছে নিন।
                </p>
              </div>

              <button
                onClick={() => handleRunAnalysis()}
                disabled={analyzing}
                className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-xs bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
              >
                {analyzing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>AI বিশ্লেষণ চলছে...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>সহজ বাংলায় AI অনুবাদ করুন</span>
                  </>
                )}
              </button>
            </div>

            {/* Input Inputs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  হিমোগ্লোবিন (Hb)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={inputHb}
                    onChange={(e) => setInputHb(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">g/dL</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: ১২.০ - ১৬.০</span>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  প্লাটিলেট (Platelet)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="5000"
                    value={inputPlatelet}
                    onChange={(e) => setInputPlatelet(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">/µL</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: ১৫০,০০০ - ৪৫০,০০০</span>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  সিরাম ক্রিয়েটিনিন (Kidney)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={inputCreatinine}
                    onChange={(e) => setInputCreatinine(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">mg/dL</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: ০.৬ - ১.২</span>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  লিভার SGPT / ALT
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="1"
                    value={inputSgpt}
                    onChange={(e) => setInputSgpt(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">U/L</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: ৭ - ৪৫</span>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  HbA1c (৩ মাসের সুগার)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={inputHba1c}
                    onChange={(e) => setInputHba1c(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">%</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: &lt; ৫.৭%</span>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  টোটাল কোলেস্টেরল
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="5"
                    value={inputCholesterol}
                    onChange={(e) => setInputCholesterol(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">mg/dL</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: &lt; ২০০</span>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  সিরাম ইউরিক এসিড
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={inputUricAcid}
                    onChange={(e) => setInputUricAcid(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">mg/dL</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: ৩.৫ - ৭.২</span>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  খালি পেটে সুগার (FBS)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={inputFbs}
                    onChange={(e) => setInputFbs(e.target.value)}
                    className="w-full bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                  <span className="text-[10px] text-slate-400 font-bold shrink-0">mmol/L</span>
                </div>
                <span className="text-[10px] text-slate-500 mt-1 block">স্বাভাবিক: ৪.০ - ৫.৬</span>
              </div>
            </div>
          </div>

          {/* AI Analysis Display Card */}
          {analysisResult && (
            <div className="p-6 sm:p-8 rounded-3xl glass-card border border-teal-500/40 bg-slate-900/90 space-y-6 shadow-2xl shadow-teal-950/20">
              {/* Executive Assessment Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400 bg-teal-500/10 px-2.5 py-0.5 rounded-full border border-teal-500/20">
                      সহজ ভাষায় AI রিপোর্ট অনুবাদ সম্পন্ন
                    </span>
                    <span className="text-[10px] text-slate-400">
                      তারিখ: {analysisResult.reportDate}
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    {analysisResult.reportTitle}
                  </h3>
                </div>

                {/* Risk Level Badge */}
                <div className="flex items-center gap-3">
                  <div
                    className={`px-4 py-2 rounded-2xl border flex items-center gap-2 ${
                      analysisResult.riskLevel === 'OPTIMAL'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                        : analysisResult.riskLevel === 'MILD_ATTENTION'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    }`}
                  >
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span>
                    </span>
                    <span className="text-xs font-black uppercase tracking-wide">
                      {analysisResult.riskLevel === 'OPTIMAL'
                        ? 'সব রিপোর্ট স্বাভাবিক (Safe)'
                        : analysisResult.riskLevel === 'MILD_ATTENTION'
                        ? 'হালকা সতর্কতা প্রয়োজন (Mild Attention)'
                        : 'চিকিৎসকের সাথে পরামর্শ জরুরি (Alert)'}
                    </span>
                  </div>

                  {/* Medical Vault Auto-Sync Badge */}
                  <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-400 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="hidden sm:inline">মেডিকেল ভল্টে সিঙ্কড</span>
                  </div>
                </div>
              </div>

              {/* Layman Bengali Summary Box */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-teal-950/40 via-slate-900 to-cyan-950/40 border border-teal-500/30 space-y-2">
                <span className="text-xs font-bold text-teal-300 uppercase tracking-wider flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-teal-400" />
                  সাধারণ ভাষায় সার্বিক অবস্থা (Executive Layman Summary):
                </span>
                <p className="text-sm text-slate-200 leading-relaxed font-medium">
                  {analysisResult.overallBengaliSummary}
                </p>
              </div>

              {/* Detailed Parameter Explanations Grid */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  প্রতিটি প্যারামিটারের সহজ ব্যাখ্যা ও খাদ্যপরামর্শ:
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysisResult.analyzedParameters?.map((param: AnalyzedParameterItem, i: number) => {
                    const isNormal = param.status === 'NORMAL';
                    const isLow = param.status === 'LOW' || param.status === 'CRITICAL' && param.value < parseFloat(param.normalRange);

                    return (
                      <div
                        key={i}
                        className={`p-5 rounded-2xl border transition-all ${
                          isNormal
                            ? 'bg-white/[0.02] border-white/10 hover:border-emerald-500/30'
                            : 'bg-rose-500/[0.04] border-rose-500/30 hover:border-rose-500/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div>
                            <span className="text-xs font-bold text-slate-400 block">
                              {param.bengaliMeaning}
                            </span>
                            <h5 className="text-sm font-black text-white">{param.parameter}</h5>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-xl text-xs font-extrabold uppercase shrink-0 border ${
                              isNormal
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : param.status === 'LOW'
                                ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            }`}
                          >
                            {isNormal ? '✓ স্বাভাবিক' : param.status === 'LOW' ? '↓ কম/নিম্ন' : '↑ উচ্চ/বেশি'}
                          </span>
                        </div>

                        {/* Value vs Reference Range */}
                        <div className="flex items-baseline gap-2 mb-3 bg-white/5 p-2 rounded-xl">
                          <span className="text-xs text-slate-400">প্রাপ্ত মাত্রা:</span>
                          <span className="text-base font-black text-white font-mono">
                            {param.value} {param.unit}
                          </span>
                          <span className="text-xs text-slate-500">• স্বাভাবিক সীমা: {param.normalRange}</span>
                        </div>

                        {/* Plain Explanation */}
                        <p className="text-xs text-slate-300 leading-relaxed mb-3">
                          {param.plainExplanationBn}
                        </p>

                        {/* Dietary Advice */}
                        <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/20 text-xs text-teal-200">
                          <span className="font-bold text-teal-400 block mb-0.5">খাদ্যাভ্যাস ও করণীয়:</span>
                          {param.dietAdviceBn}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Doctor Consultation Questions */}
              {analysisResult.questionsForDoctor && (
                <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Info className="w-4 h-4" />
                    পরবর্তী সাক্ষাতে ডাক্তারকে যেসব প্রশ্ন করতে পারেন:
                  </span>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {analysisResult.questionsForDoctor.map((q: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-teal-400 font-bold shrink-0">{idx + 1}.</span>
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* View in Vault Link */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/10">
                <span className="text-xs text-slate-400">
                  রিপোর্টটি রোগীর এনক্রিপ্টেড মেডিকেল ভল্টে স্থায়ীভাবে সংরক্ষিত হয়েছে।
                </span>
                <Link
                  href="/dashboard"
                  prefetch={true}
                  className="flex items-center gap-2 text-xs font-bold text-teal-400 hover:text-teal-300 hover:underline active:opacity-70 cursor-pointer"
                >
                  <span>মেডিকেল ভল্টে ডকুমেন্ট দেখুন</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 2: HOME LAB SAMPLE COLLECTION BOOKING                     */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'home-collection' && (
        <div className="space-y-6">
          {/* Active Bookings Tracker Banner (if any) */}
          {bookings.length > 0 && (
            <div className="p-6 rounded-3xl glass-card border border-teal-500/30 bg-slate-900/80 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Home className="w-5 h-5 text-teal-400" />
                    <span>আপনার বর্তমান হোম স্যাম্পল কালেকশন ট্র্যাকিং</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    ল্যাব টেকনিশিয়ানের অবস্থান ও স্যাম্পল টেস্টের লাইভ স্ট্যাটাস।
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-teal-500/20 text-teal-400 border border-teal-500/30">
                  {bookings.length} টি বুকিং
                </span>
              </div>

              <div className="space-y-4">
                {bookings.map((booking) => {
                  const testsList = JSON.parse(booking.testsJson || '[]');
                  const isCompleted = booking.status === 'COMPLETED';

                  return (
                    <div
                      key={booking.id}
                      className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-cyan-400 font-mono">
                              {booking.bookingNumber}
                            </span>
                            <span className="text-slate-500">•</span>
                            <span className="text-xs text-slate-300 font-bold">
                              তারিখ: {booking.preferredDate} ({booking.timeSlot})
                            </span>
                          </div>
                          <p className="text-sm font-extrabold text-white mt-1">
                            রোগী: {booking.patientName} • ঠিকানা: {booking.address}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-xs text-slate-400 block">মোট ফি (Home Free Promo)</span>
                          <span className="text-lg font-black text-emerald-400 font-mono">
                            ৳{booking.totalAmount}
                          </span>
                        </div>
                      </div>

                      {/* Technician details */}
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white/5 text-xs text-slate-300">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-teal-400" />
                          <span>নির্ধারিত টেকনিশিয়ান: <strong className="text-white">{booking.technicianName}</strong></span>
                          <span className="text-slate-500">•</span>
                          <Phone className="w-3.5 h-3.5 text-cyan-400" />
                          <span className="font-mono text-cyan-300">{booking.technicianPhone}</span>
                        </div>

                        <span className="text-[11px] text-teal-300 font-semibold">
                          স্ট্যাটাস: {booking.status === 'TECHNICIAN_ASSIGNED' ? 'টেকনিশিয়ান রওনা দিয়েছেন' : booking.status}
                        </span>
                      </div>

                      {/* Step Progress Tracker */}
                      <div className="pt-2">
                        <div className="grid grid-cols-4 gap-2 text-center">
                          <div className="flex flex-col items-center">
                            <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center mb-1">
                              ✓
                            </span>
                            <span className="text-[10px] font-bold text-emerald-400">বুকিং সম্পন্ন</span>
                          </div>

                          <div className="flex flex-col items-center">
                            <span className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center mb-1">
                              ✓
                            </span>
                            <span className="text-[10px] font-bold text-emerald-400">টেকনিশিয়ান নির্ধারিত</span>
                          </div>

                          <div className="flex flex-col items-center">
                            <span className={`w-6 h-6 rounded-full font-bold text-xs flex items-center justify-center mb-1 ${
                              booking.status === 'SAMPLE_COLLECTED' || isCompleted ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-400'
                            }`}>
                              {booking.status === 'SAMPLE_COLLECTED' || isCompleted ? '✓' : '৩'}
                            </span>
                            <span className="text-[10px] font-bold text-slate-300">স্যাম্পল সংগ্রহিত</span>
                          </div>

                          <div className="flex flex-col items-center">
                            <span className={`w-6 h-6 rounded-full font-bold text-xs flex items-center justify-center mb-1 ${
                              isCompleted ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-400'
                            }`}>
                              {isCompleted ? '✓' : '৪'}
                            </span>
                            <span className="text-[10px] font-bold text-slate-300">রিপোর্ট ভল্টে যুক্ত</span>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/5">
                        {!isCompleted && (
                          <button
                            onClick={() => handleUpdateBookingStatus(booking.id, 'COMPLETED')}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-teal-500/20 text-teal-300 hover:bg-teal-500/30 border border-teal-500/40 transition-all cursor-pointer"
                          >
                            স্যাম্পল টেস্ট সম্পন্ন করুন ও রিপোর্ট ভল্টে পাঠান
                          </button>
                        )}
                        {isCompleted && (
                          <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" />
                            রিপোর্ট রোগীর মেডিকেল ভল্টে যুক্ত হয়েছে!
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Test Catalog Search & Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              {['ALL', 'Hematology', 'Biochemistry', 'Diabetes', 'Kidney', 'Liver', 'Thyroid'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-teal-500 text-slate-950 shadow-sm'
                      : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {cat === 'ALL'
                    ? 'সব পরীক্ষা (All Tests)'
                    : cat === 'Hematology'
                    ? 'রক্ত (CBC)'
                    : cat === 'Biochemistry'
                    ? 'লিপিড ও হার্ট'
                    : cat === 'Diabetes'
                    ? 'ডায়াবেটিস'
                    : cat === 'Kidney'
                    ? 'কিডনি'
                    : cat === 'Liver'
                    ? 'লিভার'
                    : 'থাইরয়েড'}
                </button>
              ))}
            </div>

            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="পরীক্ষার নাম বা কোড খুঁজুন..."
                className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          {/* Tests Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTests.map((test) => {
              const isSelected = selectedTests.some((t) => t.id === test.id);

              return (
                <div
                  key={test.id}
                  className={`p-5 rounded-2xl glass-card border transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'border-teal-500/60 bg-teal-950/20 shadow-lg shadow-teal-950/20'
                      : 'border-white/10 bg-slate-900/60 hover:border-white/20'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                          {test.categoryBn || test.category}
                        </span>
                        <h4 className="text-sm font-black text-white mt-1.5 leading-snug">
                          {test.name}
                        </h4>
                      </div>

                      <span className="text-base font-black text-emerald-400 font-mono shrink-0">
                        ৳{test.price}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {test.descriptionBn || test.description}
                    </p>

                    <div className="space-y-1 pt-1 text-[11px] text-slate-400">
                      <div className="flex items-center gap-1.5">
                        <Droplet className="w-3.5 h-3.5 text-rose-400" />
                        <span>নমুনা: {test.sampleTypeBn || test.sampleType}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-teal-400" />
                        <span>রিপোর্ট ডেলিভারি: {test.reportDeliveryHours} ঘণ্টার মধ্যে ভল্টে</span>
                      </div>

                      {test.fastingRequired && (
                        <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>৮-১০ ঘণ্টা খালি পেটে থাকা আবশ্যক</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 mt-3 border-t border-white/5">
                    <button
                      onClick={() => toggleSelectTest(test)}
                      className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/30'
                          : 'bg-teal-500 text-slate-950 hover:bg-teal-400 shadow-md shadow-teal-500/20'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>তালিকা থেকে বাদ দিন</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>হোম কালেকশনে যুক্ত করুন</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {!loadingTests && filteredTests.length === 0 && (
            <div className="p-8 text-center rounded-2xl bg-white/[0.03] border border-dashed border-white/10 space-y-2.5">
              <p className="text-sm font-semibold text-slate-300">
                দুঃখিত, আপনার সার্চ বা ক্যাটাগরি অনুযায়ী কোনো ডায়াগনস্টিক টেস্ট পাওয়া যায়নি।
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('ALL');
                }}
                className="px-4 py-1.5 rounded-xl bg-teal-500/20 text-teal-400 border border-teal-500/30 text-xs font-bold hover:bg-teal-500/30 transition-colors"
              >
                সব পরীক্ষা দেখুন (Reset Filter)
              </button>
            </div>
          )}

          {/* Sticky Floating Cart Banner if tests are selected */}
          {selectedTests.length > 0 && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-full max-w-2xl px-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/95 border border-teal-500/50 backdrop-blur-2xl shadow-2xl shadow-teal-950/40 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center shrink-0">
                    <Home className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white block">
                      {selectedTests.length} টি টেস্ট নির্বাচিত হয়েছে
                    </span>
                    <span className="text-[11px] text-slate-400">
                      হোম কালেকশন ফি: <strong className="text-emerald-400 font-bold">ফ্রি (৳০)</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block uppercase">সর্বমোট</span>
                    <span className="text-base sm:text-lg font-black text-emerald-400 font-mono">
                      ৳{cartTotal}
                    </span>
                  </div>

                  <button
                    onClick={() => setShowBookingModal(true)}
                    className="px-5 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 active:scale-95 transition-all cursor-pointer"
                  >
                    বুকিং সম্পন্ন করুন
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Booking Modal */}
          {showBookingModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div className="p-6 sm:p-8 rounded-3xl bg-slate-900 border border-teal-500/40 max-w-lg w-full space-y-5 max-h-[90vh] overflow-y-auto no-scrollbar shadow-2xl">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Home className="w-5 h-5 text-teal-400" />
                      <span>হোম স্যাম্পল কালেকশন নিশ্চিত করুন</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      ল্যাব টেকনিশিয়ান আপনার দেওয়া ঠিকানায় নির্ধারিত সময়ে পৌঁছাবে।
                    </p>
                  </div>
                  <button
                    onClick={() => setShowBookingModal(false)}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Selected Tests Summary */}
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 text-xs">
                  <span className="font-bold text-slate-300 block mb-1">নির্বাচিত টেস্টসমূহ:</span>
                  {selectedTests.map((t) => (
                    <div key={t.id} className="flex justify-between text-slate-300">
                      <span>• {t.name}</span>
                      <span className="font-mono text-emerald-400">৳{t.price}</span>
                    </div>
                  ))}
                  <div className="pt-2 mt-2 border-t border-white/10 flex justify-between font-bold text-white">
                    <span>সর্বমোট বিল (হোম কালেকশন ফ্রি):</span>
                    <span className="font-mono text-emerald-400">৳{cartTotal}</span>
                  </div>
                </div>

                <form onSubmit={handleCreateBooking} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      রোগীর পূর্ণ নাম
                    </label>
                    <input
                      type="text"
                      required
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="যেমন: আসিফ কায়েস"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      যোগাযোগের মোবাইল নম্বর
                    </label>
                    <input
                      type="tel"
                      required
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      সম্পূর্ণ বাসা/অফিসের ঠিকানা (যেখানে স্যাম্পল নেওয়া হবে)
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="বাসা নং, রোড নং, ফ্ল্যাট, এলাকা (যেমন: বাসা #১২, রোড #৪, ধানমন্ডি, ঢাকা)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-300 block mb-1">
                        নমুনা সংগ্রহের তারিখ
                      </label>
                      <input
                        type="date"
                        required
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500 font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-300 block mb-1">
                        পছন্দের সময় স্লট
                      </label>
                      <select
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500"
                      >
                        <option value="07:30 AM - 09:00 AM (সকাল খালি পেট)">০৭:৩০ - ০৯:০০ AM (খালি পেট)</option>
                        <option value="09:00 AM - 10:30 AM (সকাল)">০৯:০০ - ১০:৩০ AM</option>
                        <option value="11:00 AM - 01:00 PM (দুপুর)">১১:০০ - ০১:০০ PM</option>
                        <option value="04:00 PM - 06:00 PM (বিকাল)">০৪:০০ - ০৬:০০ PM</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      পেমেন্ট মাধ্যম
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('CASH_ON_COLLECTION')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                          paymentMethod === 'CASH_ON_COLLECTION'
                            ? 'bg-teal-500 text-slate-950 border-teal-400'
                            : 'bg-white/5 text-slate-400 border-white/10'
                        }`}
                      >
                        নগদ (Cash on Sample)
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('BKASH')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                          paymentMethod === 'BKASH'
                            ? 'bg-pink-600 text-white border-pink-500'
                            : 'bg-white/5 text-slate-400 border-white/10'
                        }`}
                      >
                        bKash পেমেন্ট
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">
                      বিশেষ নির্দেশনা (ঐচ্ছিক)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="যেমন: কলিং বেল নষ্ট, ফোনে ফোন দিবেন"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submittingBooking}
                      className="w-full py-3 rounded-xl font-bold text-xs bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {submittingBooking ? 'বুকিং তৈরি হচ্ছে...' : `৳${cartTotal} প্রদান ও বুকিং কনফার্ম করুন`}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
