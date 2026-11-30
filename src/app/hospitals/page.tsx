'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Building2,
  Phone,
  MapPin,
  AlertTriangle,
  HeartPulse,
  Navigation,
  Search,
  CheckCircle2,
  Clock,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Filter,
  RotateCw,
  Compass,
  X,
  Ambulance,
  Radio,
  Sparkles,
  Zap,
  Activity,
  BedDouble,
  Check,
} from 'lucide-react';
import BackButton from '@/components/BackButton';
import { HospitalBedData } from '@/app/api/hospitals/beds/route';

interface Reservation {
  token: string;
  hospitalId: string;
  hospitalName: string;
  hospitalNameBn: string;
  hospitalPhone: string;
  address: string;
  patientName: string;
  emergencyType: string;
  contactPhone: string;
  etaMinutes: number;
  requireVentilator: boolean;
  status: string;
  createdAt: string;
  expiresAt: string;
}

export default function HospitalBedRadarPage() {
  const [hospitals, setHospitals] = useState<HospitalBedData[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = sessionStorage.getItem('aura_cached_hospital_telemetry');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.hospitals && parsed.hospitals.length > 0) return parsed.hospitals;
        }
      } catch (e) {}
    }
    return [];
  });
  const [summary, setSummary] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = sessionStorage.getItem('aura_cached_hospital_telemetry');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.summary) return parsed.summary;
        }
      } catch (e) {}
    }
    return null;
  });
  const [loading, setLoading] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = sessionStorage.getItem('aura_cached_hospital_telemetry');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.hospitals && parsed.hospitals.length > 0) return false;
        }
      } catch (e) {}
    }
    return true;
  });
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBedType, setSelectedBedType] = useState('ALL');
  const [selectedHospitalType, setSelectedHospitalType] = useState('ALL');
  const [onlyVentilators, setOnlyVentilators] = useState(false);

  // Real GPS Coordinates & Area Name (Live Auto-Trace)
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>({ lat: 23.7340, lng: 90.3660 });
  const [locationName, setLocationName] = useState('হাজারীবাগ, ঢাকা');

  // Modal State for Pre-Arrival Emergency Bed Hold
  const [holdModalHospital, setHoldModalHospital] = useState<HospitalBedData | null>(null);
  const [holdForm, setHoldForm] = useState({
    patientName: 'Swapon barman',
    patientAge: '28',
    gender: 'Male',
    bloodGroup: 'O+',
    emergencyType: 'রোড এক্সিডেন্ট / ট্রমা ও ফ্র্যাকচার',
    contactPhone: '+880 1712-345678',
    etaMinutes: '15',
    requireVentilator: true,
    emergencyNotes: 'অ্যাম্বুলেন্সে হাই-ফ্লো অক্সিজেন চলছে, অতিরিক্ত রক্তক্ষরণ',
  });
  const [submittingHold, setSubmittingHold] = useState(false);
  const [activeReservation, setActiveReservation] = useState<Reservation | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>('35:00');

  // Automatic Real GPS & Location Tracing on Mount
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          setUserCoords({ lat, lng });
          try {
            const res = await fetch(`/api/geo/locate?lat=${lat}&lng=${lng}`);
            if (res.ok) {
              const data = await res.json();
              if (data.displayName) {
                setLocationName(data.displayName);
              }
            }
          } catch (e) {}
        },
        async () => {
          try {
            const res = await fetch('/api/geo/locate');
            if (res.ok) {
              const data = await res.json();
              if (data.displayName) setLocationName(data.displayName);
              if (data.lat && data.lng) setUserCoords({ lat: data.lat, lng: data.lng });
            }
          } catch (e) {
            setLocationName('হাজারীবাগ, ঢাকা');
          }
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    } else {
      fetch('/api/geo/locate')
        .then((r) => r.json())
        .then((d) => {
          if (d.displayName) setLocationName(d.displayName);
          if (d.lat && d.lng) setUserCoords({ lat: d.lat, lng: d.lng });
        })
        .catch(() => {});
    }
  }, []);

  // Fetch Hospitals Telemetry
  const fetchTelemetry = async () => {
    try {
      setRefreshing(true);
      const params = new URLSearchParams({
        bedType: selectedBedType,
        q: searchQuery,
        lat: userCoords.lat.toString(),
        lng: userCoords.lng.toString(),
      });
      const res = await fetch(`/api/hospitals/beds?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setHospitals(json.hospitals || []);
        setSummary(json.summary || null);
        try {
          sessionStorage.setItem('aura_cached_hospital_telemetry', JSON.stringify({
            hospitals: json.hospitals,
            summary: json.summary,
            coords: { lat: userCoords.lat, lng: userCoords.lng },
          }));
        } catch (e) {}
        if (json.activeReservations && json.activeReservations.length > 0 && !activeReservation) {
          setActiveReservation(json.activeReservations[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching hospital beds:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // 0ms Instant Hydration from cache
  useEffect(() => {
    try {
      const cached = sessionStorage.getItem('aura_cached_hospital_telemetry');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.hospitals && parsed.hospitals.length > 0) {
          setHospitals(parsed.hospitals);
          if (parsed.summary) setSummary(parsed.summary);
          setLoading(false);
        }
      }
    } catch (e) {}
  }, []);

  // Re-fetch on filter change
  useEffect(() => {
    fetchTelemetry();
  }, [selectedBedType, searchQuery, userCoords.lat, userCoords.lng]);

  // Reservation Countdown Timer
  useEffect(() => {
    if (!activeReservation) return;
    const interval = setInterval(() => {
      const diff = new Date(activeReservation.expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft('00:00 (Expired)');
        clearInterval(interval);
      } else {
        const m = Math.floor(diff / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [activeReservation]);

  // Handle Pre-Arrival Emergency Bed Hold Submission
  const handleHoldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holdModalHospital) return;
    try {
      setSubmittingHold(true);
      const res = await fetch('/api/hospitals/beds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hospitalId: holdModalHospital.id,
          patientName: holdForm.patientName,
          patientAge: holdForm.patientAge,
          gender: holdForm.gender,
          bloodGroup: holdForm.bloodGroup,
          emergencyType: holdForm.emergencyType,
          contactPhone: holdForm.contactPhone,
          etaMinutes: parseInt(holdForm.etaMinutes),
          requireVentilator: holdForm.requireVentilator,
          emergencyNotes: holdForm.emergencyNotes,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setActiveReservation(json.reservation);
        setHoldModalHospital(null);
        fetchTelemetry();
      } else {
        alert('বেড হোল্ড করতে সমস্যা হয়েছে। দয়া করে সরাসরি ইমার্জেন্সি হটলাইনে কল করুন।');
      }
    } catch (err) {
      console.error('Error submitting bed hold:', err);
      alert('ইন্টারনেট সংযোগ চেক করুন অথবা সরাসরি হটলাইনে কল করুন।');
    } finally {
      setSubmittingHold(false);
    }
  };

  // Client-side filter for Hospital Type & Ventilator
  const filteredHospitals = hospitals.filter((h) => {
    if (selectedHospitalType !== 'ALL' && h.type !== selectedHospitalType) return false;
    if (onlyVentilators && h.bedCounts.icu.withVentilator <= 0) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fade-in text-white">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <BackButton label="ড্যাশবোর্ডে ফিরুন" href="/dashboard" />
        <div className="flex items-center gap-2">
          <a
            href="tel:999"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-md transition-all"
          >
            <Ambulance className="w-4 h-4" />
            <span>৯৯৯ অ্যাম্বুলেন্স</span>
          </a>
          <button
            onClick={fetchTelemetry}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs border border-white/10 transition-colors"
          >
            <RotateCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
        </div>
      </div>

      {/* Main Header Banner with Live Pulse */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-slate-900/95 via-rose-950/40 to-slate-900/95 border border-rose-500/40 shadow-2xl backdrop-blur-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
              </span>
              <span className="text-[11px] font-black uppercase tracking-wider text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full border border-rose-500/20">
                Live Hospital Bed & ICU Radar
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 text-xs font-bold">
                <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>{locationName}</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              লাইভ হসপিটাল বেড ও আইসিইউ ফাইন্ডার
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              জরুরি মুহূর্তে অ্যাম্বুলেন্সে থাকা অবস্থাতেই নিকটস্থ হাসপাতালগুলোর আইসিইউ (ICU), সিসিইউ (CCU), এনআইসিইউ ও ভেন্টিলেটর স্ট্যাটাস লাইভ ট্র্যাক করুন এবং প্রি-অ্যারাইভাল বেড হোল্ড নিশ্চিত করুন।
            </p>
          </div>

          {/* Quick SOS Shortcut */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <Link
              href="/emergency"
              prefetch={true}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-xs sm:text-sm shadow-xl shadow-red-600/30 transition-all active:scale-95 cursor-pointer"
            >
              <Radio className="w-4 h-4 animate-pulse" />
              <span>জরুরি SOS ব্রডকাস্ট</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ACTIVE BED HOLD NOTIFICATION BANNER (When User Holds a Bed) */}
      {activeReservation && (
        <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-950/80 via-slate-900 to-emerald-950/80 border-2 border-emerald-500/60 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black text-[10px] uppercase">
                  CONFIRMED EN-ROUTE
                </span>
                <span className="font-mono text-xs font-black text-emerald-400">
                  TOKEN: {activeReservation.token}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white">
                {activeReservation.hospitalNameBn} ({activeReservation.hospitalName})
              </h3>
              <p className="text-xs text-slate-300">
                রোগী: <strong>{activeReservation.patientName}</strong> • ট্রমা: {activeReservation.emergencyType} • অ্যাম্বুলেন্স ETA: {activeReservation.etaMinutes} মিনিট
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Live Countdown */}
            <div className="px-4 py-2 rounded-2xl bg-slate-900 border border-emerald-500/30 text-center">
              <span className="text-[10px] text-slate-400 uppercase tracking-widest block font-bold">
                HOLD TIME REMAINING
              </span>
              <span className="font-mono text-xl font-black text-emerald-400 block">
                {timeLeft}
              </span>
            </div>

            {/* Direct ER Call */}
            <a
              href={`tel:${activeReservation.hospitalPhone}`}
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition-transform active:scale-95 shadow-lg shadow-emerald-500/20"
            >
              <Phone className="w-4 h-4" />
              <span>ইমার্জেন্সি ডেস্কে কল</span>
            </a>

            {/* Close Token */}
            <button
              onClick={() => setActiveReservation(null)}
              className="w-10 h-10 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              title="ডিসমিস করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Real-time Summary Cards Bar */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-rose-500/30 shadow-lg flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-400">
              AVAILABLE ICU
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-white">{summary.availableIcu}</span>
              <span className="text-xs text-slate-400">বেড</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-bold mt-1">
              {summary.availableVentilators}টি ভেন্টিলেটর রেডি
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/80 border border-red-500/30 shadow-lg flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-red-400">
              AVAILABLE CCU
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-white">{summary.availableCcu}</span>
              <span className="text-xs text-slate-400">বেড</span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium mt-1">কার্ডিয়াক কেয়ার</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/80 border border-amber-500/30 shadow-lg flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
              AVAILABLE NICU
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-white">{summary.availableNicu}</span>
              <span className="text-xs text-slate-400">বেড</span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium mt-1">নবজাতক আইসিইউ</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/80 border border-cyan-500/30 shadow-lg flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
              AVAILABLE HDU
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-white">{summary.availableHdu}</span>
              <span className="text-xs text-slate-400">বেড</span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium mt-1">হাই ডিপেন্ডেন্সি</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/80 border border-emerald-500/30 shadow-lg flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
              GENERAL & CABIN
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-white">{summary.availableGeneral}</span>
              <span className="text-xs text-slate-400">বেড</span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium mt-1">ওয়ার্ড ও কেবিন</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/80 border border-purple-500/30 shadow-lg flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-400">
              MONITORED
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-white">{summary.totalHospitals}</span>
              <span className="text-xs text-slate-400">হাসপাতাল</span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium mt-1">লাইভ সিঙ্ক চালু</span>
          </div>
        </div>
      )}

      {/* Filter and Search Controls */}
      <div className="p-5 rounded-3xl bg-slate-900/80 border border-white/10 space-y-4">
        {/* Bed Type Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {[
            { id: 'ALL', label: 'সকল ধরনের বেড (All Beds)' },
            { id: 'ICU', label: '🚨 ICU (ইনটেনসিভ কেয়ার)' },
            { id: 'CCU', label: '❤️ CCU (কার্ডিয়াক কেয়ার)' },
            { id: 'NICU', label: '👶 NICU (নবজাতক)' },
            { id: 'HDU', label: '🩺 HDU (হাই ডিপেন্ডেন্সি)' },
            { id: 'GENERAL', label: '🛏️ জেনারেল কেবিন / ওয়ার্ড' },
            { id: 'DIALYSIS', label: '💧 ডায়ালাইসিস ইউনিট' },
          ].map((type) => (
            <button
              key={type.id}
              onClick={() => setSelectedBedType(type.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedBedType === type.id
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-md shadow-rose-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>

        {/* Search, Hospital Type & Ventilator Toggle */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Box (6 cols) */}
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="হাসপাতালের নাম অথবা এরিয়া লিখুন (যেমন: ধানমন্ডি, পান্থপথ, শাহবাগ, উত্তরা...)"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-rose-500"
            />
          </div>

          {/* Hospital Type Filter (3 cols) */}
          <div className="md:col-span-3">
            <select
              value={selectedHospitalType}
              onChange={(e) => setSelectedHospitalType(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-white text-xs font-bold focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">সকল হাসপাতাল (Govt & Private)</option>
              <option value="GOVERNMENT">🏛️ সরকারি হাসপাতাল (Government)</option>
              <option value="PRIVATE">🏢 বেসরকারি হাসপাতাল (Private)</option>
              <option value="SPECIALIZED">🩺 বিশেষায়িত ইনস্টিটিউট (Specialized)</option>
            </select>
          </div>

          {/* Ventilator Ready Toggle (3 cols) */}
          <div className="md:col-span-3 flex items-center justify-end">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-300">
              <input
                type="checkbox"
                checked={onlyVentilators}
                onChange={(e) => setOnlyVentilators(e.target.checked)}
                className="w-4 h-4 rounded text-rose-500 focus:ring-0 bg-slate-950 border-white/20"
              />
              <span>শুধুমাত্র ভেন্টিলেটর যুক্ত আইসিইউ</span>
            </label>
          </div>
        </div>
      </div>

      {/* Hospital Cards Grid */}
      {loading ? (
        <div className="py-16 text-center space-y-3">
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-400">নিকটস্থ হাসপাতালগুলোর লাইভ আইসিইউ ও বেড ডাটা লোড হচ্ছে...</p>
        </div>
      ) : filteredHospitals.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-slate-900/60 border border-white/10 space-y-3">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
          <h3 className="text-base font-bold text-white">কোনো হাসপাতাল পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-400">
            আপনার ফিল্টার বা অনুসন্ধানের শর্ত শিথিল করে পুনরায় চেষ্টা করুন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredHospitals.map((hospital) => {
            const isGovt = hospital.type === 'GOVERNMENT';
            const isSpecialized = hospital.type === 'SPECIALIZED';
            const icuAvail = hospital.bedCounts.icu.available;

            return (
              <div
                key={hospital.id}
                className="rounded-3xl p-6 bg-slate-900/85 border border-white/10 hover:border-rose-500/40 shadow-xl transition-all duration-200 flex flex-col justify-between gap-5 relative overflow-hidden group"
              >
                {/* Top Row: Name, Type & Distance */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                            isGovt
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : isSpecialized
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                              : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                          }`}
                        >
                          {isGovt ? '🏛️ সরকারি হাসপাতাল' : isSpecialized ? '🩺 বিশেষায়িত ইনস্টিটিউট' : '🏢 বেসরকারি হাসপাতাল'}
                        </span>

                        <span className="text-[9px] text-slate-400 font-medium">
                          আপডেট: {hospital.lastUpdatedMinutesAgo} মিনিট আগে
                        </span>
                      </div>

                      <h3 className="text-lg font-black text-white group-hover:text-rose-300 transition-colors">
                        {hospital.nameBn}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium mt-0.5">
                        {hospital.name}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{hospital.address}</span>
                      </p>
                    </div>

                    {/* Live Distance & Ambulance ETA Badge */}
                    <div className="px-3.5 py-1.5 rounded-2xl bg-slate-950 border border-white/10 text-right shrink-0">
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        AMBULANCE ETA
                      </span>
                      <span className="text-sm font-black text-rose-400 flex items-center justify-end gap-1">
                        <Ambulance className="w-3.5 h-3.5" />
                        <span>~{hospital.etaMinutes} মিনিট</span>
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {hospital.distanceKm} km দূরত্ব
                      </span>
                    </div>
                  </div>

                  {/* Bed Counts Matrix */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-4">
                    {/* ICU */}
                    <div
                      className={`p-2 rounded-xl text-center border ${
                        icuAvail > 0
                          ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                          : 'bg-slate-950 border-white/5 text-slate-500 opacity-60'
                      }`}
                    >
                      <span className="text-[8px] font-bold uppercase block tracking-wider">ICU</span>
                      <span className="text-base font-black block leading-none my-0.5">
                        {icuAvail > 0 ? `${icuAvail} খালি` : 'FULL'}
                      </span>
                      <span className="text-[7.5px] block opacity-75">
                        ভেন্টিলেটর: {hospital.bedCounts.icu.withVentilator}
                      </span>
                    </div>

                    {/* CCU */}
                    <div className="p-2 rounded-xl text-center bg-slate-950 border border-white/10 text-slate-200">
                      <span className="text-[8px] font-bold uppercase block text-slate-400">CCU</span>
                      <span className="text-base font-black block leading-none my-0.5 text-white">
                        {hospital.bedCounts.ccu.available} খালি
                      </span>
                      <span className="text-[7.5px] block text-slate-400">কার্ডিয়াক</span>
                    </div>

                    {/* NICU */}
                    <div className="p-2 rounded-xl text-center bg-slate-950 border border-white/10 text-slate-200">
                      <span className="text-[8px] font-bold uppercase block text-slate-400">NICU</span>
                      <span className="text-base font-black block leading-none my-0.5 text-white">
                        {hospital.bedCounts.nicu.available} খালি
                      </span>
                      <span className="text-[7.5px] block text-slate-400">নবজাতক</span>
                    </div>

                    {/* HDU */}
                    <div className="p-2 rounded-xl text-center bg-slate-950 border border-white/10 text-slate-200">
                      <span className="text-[8px] font-bold uppercase block text-slate-400">HDU</span>
                      <span className="text-base font-black block leading-none my-0.5 text-white">
                        {hospital.bedCounts.hdu.available} খালি
                      </span>
                      <span className="text-[7.5px] block text-slate-400">ডিপেন্ডেন্সি</span>
                    </div>

                    {/* General / Cabin */}
                    <div className="p-2 rounded-xl text-center bg-slate-950 border border-white/10 text-slate-200">
                      <span className="text-[8px] font-bold uppercase block text-slate-400">কেবিন/ওয়ার্ড</span>
                      <span className="text-base font-black block leading-none my-0.5 text-emerald-400">
                        {hospital.bedCounts.general.available} খালি
                      </span>
                      <span className="text-[7.5px] block text-slate-400">জেনারেল</span>
                    </div>

                    {/* Dialysis */}
                    <div className="p-2 rounded-xl text-center bg-slate-950 border border-white/10 text-slate-200">
                      <span className="text-[8px] font-bold uppercase block text-slate-400">ডায়লাইসিস</span>
                      <span className="text-base font-black block leading-none my-0.5 text-cyan-400">
                        {hospital.bedCounts.dialysis.available} ইউনিট
                      </span>
                      <span className="text-[7.5px] block text-slate-400">কিডনি</span>
                    </div>
                  </div>

                  {/* Facilities Tags & Pricing */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] pt-3 border-t border-white/5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {hospital.facilities.slice(0, 3).map((f, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-white/5 text-slate-300 font-medium text-[10px]">
                          ✓ {f}
                        </span>
                      ))}
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-medium block">
                        আইসিইউ খরচ: <strong className="text-rose-400">{hospital.pricing.icuPerDay}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons: Hotline Call, Pre-Arrival Bed Hold & Map Navigation */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                  {/* Direct Emergency Hotline Call */}
                  <a
                    href={`tel:${hospital.emergencyHotline}`}
                    className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-white/10 transition-all active:scale-95 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5 text-rose-400" />
                    <span>ইমার্জেন্সি কল: {hospital.emergencyHotline}</span>
                  </a>

                  {/* Pre-Arrival Emergency Bed Hold Modal Trigger */}
                  <button
                    onClick={() => {
                      setHoldModalHospital(hospital);
                      setHoldForm((prev) => ({
                        ...prev,
                        etaMinutes: (hospital.etaMinutes || 15).toString(),
                      }));
                    }}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/30 transition-all active:scale-95 shrink-0 cursor-pointer"
                  >
                    <Ambulance className="w-3.5 h-3.5" />
                    <span>জরুরি বেড বুক করুন</span>
                  </button>

                  {/* Google Maps Route Navigation */}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.coordinates.lat},${hospital.coordinates.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 flex items-center justify-center transition-all active:scale-95 cursor-pointer border border-white/10 shrink-0"
                    title="গুগল ম্যাপে জরুরি রুট দেখুন"
                  >
                    <Navigation className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* PRE-ARRIVAL EMERGENCY BED HOLD MODAL */}
      {/* ========================================================================= */}
      {holdModalHospital && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-fade-in">
          <div className="relative w-full max-w-lg bg-[#09152b] border border-rose-500/40 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-900/60 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0">
                  <Ambulance className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                    <span>প্রি-অ্যারাইভাল ট্রমা ও বেড হোল্ড</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      Emergency Alert
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    {holdModalHospital.nameBn} • ইমার্জেন্সি ডেস্ক
                  </p>
                </div>
              </div>

              <button
                onClick={() => setHoldModalHospital(null)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleHoldSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-200">
                ⚠️ <strong>জরুরি নির্দেশনা:</strong> এই ফর্মটি সাবমিট করলে হাসপাতালের ট্রমা ডেস্কে তাৎক্ষণিক অ্যারাইভাল অ্যালার্ট চলে যাবে এবং আপনার জন্য ৩৫ মিনিটের একটি বেড রিজার্ভেশন টোকেন ইস্যু হবে।
              </div>

              {/* Patient Name & Age */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">রোগীর নাম (Patient Name) *</label>
                  <input
                    type="text"
                    required
                    value={holdForm.patientName}
                    onChange={(e) => setHoldForm({ ...holdForm, patientName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">বয়স ও লিঙ্গ (Age & Gender)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="বয়স"
                      value={holdForm.patientAge}
                      onChange={(e) => setHoldForm({ ...holdForm, patientAge: e.target.value })}
                      className="w-20 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold"
                    />
                    <select
                      value={holdForm.gender}
                      onChange={(e) => setHoldForm({ ...holdForm, gender: e.target.value })}
                      className="flex-1 px-3 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold"
                    >
                      <option value="Male">পুরুষ</option>
                      <option value="Female">মহিলা</option>
                      <option value="Child">শিশু</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Emergency Category */}
              <div>
                <label className="block text-slate-300 font-bold mb-1">ট্রমা / জরুরি অবস্থা (Emergency Condition) *</label>
                <select
                  value={holdForm.emergencyType}
                  onChange={(e) => setHoldForm({ ...holdForm, emergencyType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold focus:outline-none focus:border-rose-500"
                >
                  <option value="রোড এক্সিডেন্ট / ট্রমা ও ফ্র্যাকচার">🚨 সড়ক দুর্ঘটনা / গভীর ট্রমা ও রক্তক্ষরণ</option>
                  <option value="হার্ট অ্যাটাক / কার্ডিয়াক অ্যারেস্ট">❤️ হার্ট অ্যাটাক / তীব্র বুকে ব্যথা ও ঘাম</option>
                  <option value="ব্রেন স্ট্রোক / প্যারালাইসিস">🧠 ব্রেন স্ট্রোক / হঠাৎ অবশ বা কথা জড়ানো</option>
                  <option value="শ্বাসকষ্ট / তীব্র রেসপিরেটরি ফেইলিউর">🫁 তীব্র শ্বাসকষ্ট / অক্সিজেন স্যাচুরেশন ড্রপ</option>
                  <option value="নবজাতক বা শিশুর জরুরি অবস্থা">👶 নবজাতকের শ্বাসকষ্ট / খিঁচুনি (NICU Need)</option>
                  <option value="অন্যান্য জরুরি সার্জারি">🩺 অন্যান্য গুরুতর অবস্থা</option>
                </select>
              </div>

              {/* Emergency Contact Phone & ETA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">অ্যাম্বুলেন্স / স্বজনের ফোন *</label>
                  <input
                    type="text"
                    required
                    value={holdForm.contactPhone}
                    onChange={(e) => setHoldForm({ ...holdForm, contactPhone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-mono font-bold focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">সম্ভাব্য পৌঁছানোর সময় (Ambulance ETA)</label>
                  <select
                    value={holdForm.etaMinutes}
                    onChange={(e) => setHoldForm({ ...holdForm, etaMinutes: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold"
                  >
                    <option value="5">৫ মিনিটের মধ্যে</option>
                    <option value="10">১০ মিনিটের মধ্যে</option>
                    <option value="15">১৫ মিনিটের মধ্যে</option>
                    <option value="20">২০ মিনিটের মধ্যে</option>
                    <option value="30">৩০ মিনিটের মধ্যে</option>
                  </select>
                </div>
              </div>

              {/* Ventilator Toggle */}
              <div className="p-3 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-between">
                <div>
                  <span className="font-bold text-white block">ভেন্টিলেটর সাপোর্ট প্রয়োজন?</span>
                  <span className="text-[10px] text-slate-400">আইসিইউতে মেকানিক্যাল ভেন্টিলেটর স্ট্যাটাস</span>
                </div>
                <input
                  type="checkbox"
                  checked={holdForm.requireVentilator}
                  onChange={(e) => setHoldForm({ ...holdForm, requireVentilator: e.target.checked })}
                  className="w-5 h-5 rounded text-rose-500 bg-slate-950 border-white/20 focus:ring-0 cursor-pointer"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-slate-300 font-bold mb-1">অতিরিক্ত জরুরি নোট (Paramedic Notes)</label>
                <textarea
                  rows={2}
                  value={holdForm.emergencyNotes}
                  onChange={(e) => setHoldForm({ ...holdForm, emergencyNotes: e.target.value })}
                  placeholder="যেমন: অক্সিজেন ৫ লিটার চলছে, রক্তচাপ ৮০/৫০..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setHoldModalHospital(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submittingHold}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold transition-all shadow-lg shadow-rose-600/30 disabled:opacity-50"
                >
                  {submittingHold ? (
                    <RotateCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Ambulance className="w-4 h-4" />
                  )}
                  <span>{submittingHold ? 'বেড হোল্ড হচ্ছে...' : 'বেড হোল্ড ও অ্যারাইভাল অ্যালার্ট পাঠান'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
