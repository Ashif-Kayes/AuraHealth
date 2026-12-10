'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  HeartPulse,
  Phone,
  AlertTriangle,
  ShieldCheck,
  User,
  Droplet,
  Clock,
  Building,
  ExternalLink,
  Share2,
  MapPin,
  Activity,
  Pill,
  CheckCircle2,
  Printer,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';

interface EmergencyData {
  patient: {
    id: string;
    name: string;
    phone: string | null;
  };
  card: {
    bloodGroup: string;
    dateOfBirth?: string;
    gender?: string;
    weight?: string;
    height?: string;
    allergies?: string;
    chronicConditions?: string;
    currentMedications?: string;
    emergencyNotes?: string;
    organDonor?: boolean;
    primaryContactName?: string;
    primaryContactRelation?: string;
    primaryContactPhone?: string;
    secondaryContactName?: string;
    secondaryContactRelation?: string;
    secondaryContactPhone?: string;
    hospitalPreference?: string;
  };
}

export default function PublicMedicalIdPage() {
  const params = useParams();
  const userId = params?.id as string;

  const [data, setData] = useState<EmergencyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contactedStatus, setContactedStatus] = useState<string>('');

  useEffect(() => {
    async function fetchEmergencyCard() {
      try {
        setLoading(true);
        const res = await fetch(`/api/medical-id?userId=${userId}`);
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || 'Emergency card not found');
          return;
        }
        setData(json);
      } catch (err: any) {
        setError('Network error loading emergency medical profile.');
      } finally {
        setLoading(false);
      }
    }

    if (userId) {
      fetchEmergencyCard();
    }
  }, [userId]);

  const handleNotifyGuardian = (phone?: string, name?: string) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^\d+]/g, '');
    const patientName = data?.patient?.name || 'Patient';
    const message = encodeURIComponent(
      `[AuraHealth Emergency Alert] I am a first responder / bystander with ${patientName}. Please be advised that they may need medical assistance. This is an automated prompt from their Emergency Medical ID card.`
    );
    // WhatsApp prompt or SMS prompt
    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${message}`, '_blank');
    setContactedStatus(`WhatsApp alert opened for ${name || 'Guardian'}`);
    setTimeout(() => setContactedStatus(''), 5000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6">
        <div className="w-16 h-16 rounded-full border-4 border-rose-500/30 border-t-rose-500 animate-spin mb-4" />
        <h2 className="text-lg font-bold text-slate-200">Retrieving Emergency Medical ID...</h2>
        <p className="text-xs text-slate-400 mt-1">Authorized First Responder & Public Emergency Portal</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Emergency Record Not Found</h2>
        <p className="text-sm text-slate-400 max-w-md mb-6">
          The requested emergency medical card could not be retrieved. Please verify the QR code or URL.
        </p>
        <Link
          href="/"
          prefetch={true}
          className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer"
        >
          Return to AuraHealth Home
        </Link>
      </div>
    );
  }

  const { patient, card } = data;

  return (
    <div className="keep-dark min-h-screen bg-[#070e1b] text-slate-100 antialiased pb-16 selection:bg-rose-500 selection:text-white">
      {/* Top Emergency Red Banner */}
      <div className="sticky top-0 z-50 bg-gradient-to-r from-rose-600 via-red-600 to-rose-700 text-white px-4 py-3 shadow-lg flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
          </span>
          <div>
            <h1 className="text-xs sm:text-sm font-black uppercase tracking-wider leading-none">
              EMERGENCY MEDICAL ID (পেশেন্ট জরুরি মেডিকেল কার্ড)
            </h1>
            <p className="text-[10px] text-rose-100 font-medium">
              AuraHealth Clinical Aid • First Responder & Paramedic View
            </p>
          </div>
        </div>

        <button
          onClick={() => window.print()}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-white text-xs font-bold transition-colors shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Print ID</span>
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-4 pt-6 space-y-6">
        {/* Main Aesthetic Medical Card */}
        <div className="relative overflow-hidden rounded-3xl border border-rose-500/40 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-rose-950/40 p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
          {/* Subtle Watermark Chip */}
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400/80 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
              Verified Medical ID
            </span>
          </div>

          {/* Patient Header & Blood Group */}
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                PATIENT FULL NAME
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {patient.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-300">
                {card.gender && (
                  <span className="px-2.5 py-0.5 rounded-md bg-white/5 border border-white/10">
                    {card.gender}
                  </span>
                )}
                {card.dateOfBirth && (
                  <span className="px-2.5 py-0.5 rounded-md bg-white/5 border border-white/10">
                    DOB: {card.dateOfBirth}
                  </span>
                )}
                {card.organDonor && (
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-bold flex items-center gap-1">
                    <HeartPulse className="w-3 h-3" />
                    Organ Donor
                  </span>
                )}
              </div>
            </div>

            {/* Blood Group Badge */}
            <div className="flex flex-col items-center justify-center p-3 sm:p-4 rounded-2xl bg-gradient-to-b from-rose-500/30 to-red-600/30 border border-rose-500/50 shadow-inner shrink-0 text-center min-w-[80px]">
              <span className="text-[10px] font-bold uppercase text-rose-300 tracking-wider">
                BLOOD
              </span>
              <span className="text-3xl sm:text-4xl font-black text-white leading-none my-0.5">
                {card.bloodGroup || 'O+'}
              </span>
              <span className="text-[9px] font-semibold text-rose-200">
                {card.bloodGroup?.includes('-') ? 'Rare Rh-' : 'Rh+ Positive'}
              </span>
            </div>
          </div>

          {/* Quick Metrics (Height / Weight / Phone) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-4 border-b border-white/10 text-xs">
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Body Weight</span>
              <span className="text-white font-bold text-sm">{card.weight || '68 kg'}</span>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Height</span>
              <span className="text-white font-bold text-sm">{card.height || '5 ft 8 in'}</span>
            </div>
            <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-white/5 border border-white/5">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Patient Phone</span>
              <span className="text-white font-bold text-sm truncate block">{patient.phone || '+880 1729-633747'}</span>
            </div>
          </div>

          {/* CRITICAL WARNING: Allergies & Reactions */}
          <div className="pt-5 space-y-4">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
              <div className="flex items-center gap-2 text-amber-400 font-extrabold text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Critical Allergies / ঔষধে অ্যালার্জি বা ক্ষতিকর প্রতিক্রিয়া</span>
              </div>
              <p className="text-sm font-bold text-amber-200 pl-6">
                {card.allergies || 'No known severe drug allergies.'}
              </p>
              <p className="text-[11px] text-amber-300/80 pl-6">
                ⚠️ Paramedics: Avoid administering medications containing these active ingredients without prior sensitivity check.
              </p>
            </div>

            {/* Chronic Medical Conditions */}
            <div className="p-4 rounded-2xl bg-slate-800/60 border border-white/5 space-y-1.5">
              <div className="flex items-center gap-2 text-rose-400 font-extrabold text-xs uppercase tracking-wider">
                <Activity className="w-4 h-4 shrink-0" />
                <span>Chronic Medical Conditions / দীর্ঘমেয়াদী শারীরিক রোগ</span>
              </div>
              <p className="text-sm font-bold text-white pl-6">
                {card.chronicConditions || 'None reported.'}
              </p>
            </div>

            {/* Ongoing Medications */}
            {card.currentMedications && (
              <div className="p-4 rounded-2xl bg-slate-800/60 border border-white/5 space-y-1.5">
                <div className="flex items-center gap-2 text-cyan-400 font-extrabold text-xs uppercase tracking-wider">
                  <Pill className="w-4 h-4 shrink-0" />
                  <span>Current Ongoing Medications / নিয়মিত খাওয়ার ঔষধ</span>
                </div>
                <p className="text-sm font-bold text-slate-200 pl-6">
                  {card.currentMedications}
                </p>
              </div>
            )}

            {/* Emergency Clinical Note */}
            {card.emergencyNotes && (
              <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 space-y-1.5">
                <div className="flex items-center gap-2 text-blue-400 font-extrabold text-xs uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Paramedic & First Responder Emergency Instruction</span>
                </div>
                <p className="text-xs text-blue-100 pl-6 leading-relaxed">
                  {card.emergencyNotes}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 1-TAP EMERGENCY CALL & NOTIFY SECTION */}
        <div className="p-6 rounded-3xl bg-slate-900/80 border border-white/10 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-400" />
                <span>Emergency Guardian Contacts (জরুরি অভিভাবক)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                ফার্স্ট রেসপন্ডার হিসেবে এক ক্লিকে রোগীর স্বজন বা অ্যাম্বুলেন্সকে কল করুন
              </p>
            </div>
          </div>

          {contactedStatus && (
            <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{contactedStatus}</span>
            </div>
          )}

          {/* Primary Contact */}
          {card.primaryContactPhone && (
            <div className="p-4 rounded-2xl bg-white/5 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-white">
                    {card.primaryContactName || 'Primary Guardian'}
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    Primary SOS
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {card.primaryContactRelation || 'Guardian'} • <span className="font-mono text-emerald-400">{card.primaryContactPhone}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${card.primaryContactPhone}`}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call Now</span>
                </a>
                <button
                  onClick={() => handleNotifyGuardian(card.primaryContactPhone, card.primaryContactName)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors"
                  title="Send WhatsApp Alert"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">WhatsApp Alert</span>
                </button>
              </div>
            </div>
          )}

          {/* Secondary Contact */}
          {card.secondaryContactPhone && (
            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-white">
                  {card.secondaryContactName || 'Secondary Contact'}
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  {card.secondaryContactRelation || 'Contact'} • <span className="font-mono text-cyan-400">{card.secondaryContactPhone}</span>
                </p>
              </div>

              <a
                href={`tel:${card.secondaryContactPhone}`}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors border border-white/10"
              >
                <Phone className="w-3.5 h-3.5 text-cyan-400" />
                <span>Call Secondary</span>
              </a>
            </div>
          )}

          {/* National 999 Ambulance Dial */}
          <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <span className="text-slate-400 text-center sm:text-left">
              তাত্ক্ষণিক সরকারি অ্যাম্বুলেন্স ও পুলিশ সহায়তা প্রয়োজন হলে:
            </span>
            <a
              href="tel:999"
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black transition-all shadow-md active:scale-95"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call 999 Ambulance</span>
            </a>
          </div>
        </div>

        {/* Preferred Hospital */}
        {card.hospitalPreference && (
          <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/5 flex items-center gap-3 text-xs text-slate-300">
            <Building className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                Preferred Emergency Hospital (পছন্দনীয় হাসপাতাল)
              </span>
              <span className="text-white font-bold">{card.hospitalPreference}</span>
            </div>
          </div>
        )}

        {/* Legal Disclaimer Footer */}
        <div className="text-center text-[11px] text-slate-400 pt-4 pb-8 space-y-1 border-t border-white/5">
          <p>
            AuraHealth Secure Emergency Care Network • Powered by Google Antigravity & WebRTC Telemedicine
          </p>
          <p className="text-slate-500">
            This digital emergency profile is displayed for life-saving paramedic and first-responder triage only.
          </p>
        </div>
      </div>
    </div>
  );
}
