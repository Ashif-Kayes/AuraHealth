'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  HeartPulse,
  QrCode,
  Edit3,
  X,
  Phone,
  AlertTriangle,
  ShieldCheck,
  User,
  Printer,
  Save,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Copy,
  Building,
  Activity,
  Pill,
} from 'lucide-react';
import { UserSession } from '@/lib/types';

interface Props {
  user: UserSession;
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}

export interface MedicalIdData {
  id?: string;
  userId?: string;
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
}

// ---------------------------------------------------------------------------
// Realistic Physical ID Card: FRONT SIDE (সম্মুখভাগ - No Photo, Clean Smart Card)
// ---------------------------------------------------------------------------
function MedicalCardFront({
  cardData,
  user,
}: {
  cardData: MedicalIdData;
  user: UserSession;
}) {
  const cardIdFormatted = `AH-MED-${(user?.id || '80CF1EF').slice(0, 8).toUpperCase()}`;

  return (
    <div
      className="relative overflow-hidden rounded-[14px] border-2 border-slate-900 shadow-2xl flex flex-col justify-between text-slate-900 select-none w-[85.6mm] h-[54mm] min-w-[85.6mm] min-h-[54mm] max-w-[85.6mm] max-h-[54mm] bg-white p-[3mm]"
      style={{
        boxSizing: 'border-box',
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      {/* Background Guilloche Security Watermark Pattern */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 50%, #000 1px, transparent 1px), radial-gradient(circle at 0% 0%, #000 1px, transparent 1px)',
          backgroundSize: '10px 10px, 18px 18px',
        }}
      />

      {/* Top Header Strip */}
      <div className="relative z-10 flex items-center justify-between pb-1.5 border-b border-slate-800 bg-gradient-to-r from-red-800 via-slate-900 to-red-800 text-white -m-[3mm] mb-1.5 px-[3mm] py-[1.5mm]">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-red-600 text-white flex items-center justify-center font-black text-xs shadow-sm shrink-0">
            <HeartPulse className="w-3 h-3" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-red-200 block leading-none">
              AuraHealth Emergency Medical ID
            </span>
            <span className="text-[7.5px] text-slate-300 font-medium tracking-tight block mt-0.5">
              National Health Network • ISO/IEC 7810 ID-1
            </span>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[7.5px] uppercase tracking-widest font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 shadow-xs">
            CR80 SMART
          </span>
        </div>
      </div>

      {/* Upper Row: EMV Gold Chip + NFC + Blood Group Crest */}
      <div className="relative z-10 flex items-center justify-between my-auto">
        {/* Left: Authentic Gold Smart EMV Chip + NFC waves */}
        <div className="flex items-center gap-2">
          <div className="relative w-8 h-6 rounded-sm bg-gradient-to-tr from-amber-600 via-amber-300 to-amber-500 border border-amber-800 shadow-xs overflow-hidden flex items-center justify-center shrink-0">
            <div className="absolute inset-0 border border-amber-900/40 rounded-xs m-0.5 grid grid-cols-3 grid-rows-2 gap-[1px]">
              <div className="bg-amber-400/40 border border-amber-800/20" />
              <div className="bg-amber-300/60 border border-amber-800/20" />
              <div className="bg-amber-400/40 border border-amber-800/20" />
              <div className="bg-amber-400/40 border border-amber-800/20" />
              <div className="bg-amber-300/60 border border-amber-800/20" />
              <div className="bg-amber-400/40 border border-amber-800/20" />
            </div>
            <div className="w-2.5 h-1.5 rounded-full border border-amber-900/40 bg-amber-400/50 z-10" />
          </div>

          <svg
            className="w-4 h-4 text-slate-800"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M8.5 16.5a5 5 0 0 1 0-7" />
            <path d="M12 19a8.5 8.5 0 0 1 0-12" />
            <path d="M15.5 21.5a12 12 0 0 1 0-17" />
          </svg>

          <span className="text-[7.5px] font-bold text-slate-500 uppercase tracking-widest pl-1">
            SECURE HEALTH TOKEN
          </span>
        </div>

        {/* Right: Blood Group Shield */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-red-700 border-red-900 text-white shadow-sm shrink-0">
          <div className="text-right leading-none">
            <span className="text-[6.5px] font-bold uppercase tracking-widest block text-red-200">
              BLOOD GROUP
            </span>
            <span className="text-[7px] text-white/80 block">রক্তের গ্রুপ</span>
          </div>
          <span className="text-sm font-black leading-none block">
            {cardData.bloodGroup}
          </span>
        </div>
      </div>

      {/* Middle Section: Patient Demographics & ICE Contact (Spacious & Clean without photo) */}
      <div className="relative z-10 space-y-1 my-auto">
        {/* Name & ID row */}
        <div className="flex items-baseline justify-between border-b border-slate-200 pb-0.5">
          <div>
            <span className="text-[7.5px] font-bold uppercase tracking-wider text-slate-500 block leading-none">
              PATIENT FULL NAME / রোগীর নাম
            </span>
            <h3 className="text-[12px] font-black uppercase tracking-tight text-slate-950 truncate max-w-[210px] mt-0.5 leading-none">
              {user.name}
            </h3>
          </div>

          <div className="text-right">
            <span className="text-[7px] text-slate-400 uppercase tracking-wider block leading-none">
              NATIONAL HEALTH ID
            </span>
            <span className="font-mono text-[9px] font-black text-slate-900 leading-none">
              {cardIdFormatted}
            </span>
          </div>
        </div>

        {/* Demographics Row (4 items) */}
        <div className="grid grid-cols-4 gap-1 text-[8px]">
          <div className="p-1 rounded bg-slate-100 border border-slate-300">
            <span className="block text-[6.5px] text-slate-500 uppercase">DOB (জন্মতারিখ)</span>
            <strong className="block text-slate-900 truncate font-bold text-[7.5px]">
              {cardData.dateOfBirth || '1998-05-14'}
            </strong>
          </div>
          <div className="p-1 rounded bg-slate-100 border border-slate-300">
            <span className="block text-[6.5px] text-slate-500 uppercase">GENDER (লিঙ্গ)</span>
            <strong className="block text-slate-900 truncate font-bold text-[7.5px]">
              {cardData.gender || 'MALE'}
            </strong>
          </div>
          <div className="p-1 rounded bg-slate-100 border border-slate-300">
            <span className="block text-[6.5px] text-slate-500 uppercase">WEIGHT (ওজন)</span>
            <strong className="block text-slate-900 truncate font-bold text-[7.5px]">
              {cardData.weight || '68 kg'}
            </strong>
          </div>
          <div className="p-1 rounded bg-slate-100 border border-slate-300">
            <span className="block text-[6.5px] text-slate-500 uppercase">ORGAN DONOR</span>
            <strong className="block text-emerald-700 font-bold text-[7.5px] truncate">
              {cardData.organDonor ? 'YES ✓' : 'NO'}
            </strong>
          </div>
        </div>

        {/* Primary ICE Guardian Contact */}
        <div className="p-1.5 rounded-md border bg-red-50 border-red-300 text-slate-950 text-[8px] flex items-center justify-between">
          <div>
            <span className="font-bold uppercase tracking-wider text-[7px] text-red-600 block leading-none">
              ICE (জরুরি অভিভাবক):
            </span>
            <div className="font-bold truncate mt-0.5 text-[8.5px]">
              {cardData.primaryContactName || 'Sharif Barman'}{' '}
              <span className="font-normal text-slate-600 text-[7.5px]">
                ({cardData.primaryContactRelation || 'Guardian'})
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[6.5px] uppercase text-slate-500 block leading-none">জরুরি ফোন</span>
            <span className="font-mono font-black text-red-700 text-[9.5px]">
              {cardData.primaryContactPhone || '+880 1712-345678'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Edge: Barcode & Tracking */}
      <div className="relative z-10 pt-1 border-t border-slate-300 flex items-center justify-between text-slate-700 mt-auto">
        {/* Fake Code 128 Laser Barcode */}
        <div className="flex items-center gap-[1.5px] h-3.5 overflow-hidden">
          {[4, 2, 5, 1, 3, 2, 6, 2, 4, 1, 3, 5, 2, 4, 1, 6, 2, 3, 5, 2, 4, 2, 5, 3, 1, 4, 2, 5, 2, 4, 3, 1, 5, 2, 4, 2].map((w, i) => (
            <div
              key={i}
              className="h-full bg-slate-900"
              style={{ width: `${w}px` }}
            />
          ))}
        </div>

        <span className="font-mono text-[7.5px] tracking-widest uppercase font-bold">
          *{cardIdFormatted}*
        </span>

        <span className="text-[6.5px] font-bold text-red-600 uppercase tracking-tight">
          IMMUNITY & ICE IDENTIFIER
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Realistic Physical ID Card: BACK SIDE (পশ্চাৎভাগ - Critical Warnings & Live QR)
// ---------------------------------------------------------------------------
function MedicalCardBack({
  cardData,
  qrCodeUrl,
}: {
  cardData: MedicalIdData;
  user: UserSession;
  qrCodeUrl: string;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-[14px] border-2 border-slate-900 shadow-2xl flex flex-col justify-between text-slate-900 select-none w-[85.6mm] h-[54mm] min-w-[85.6mm] min-h-[54mm] max-w-[85.6mm] max-h-[54mm] bg-white p-[3mm]"
      style={{
        boxSizing: 'border-box',
        printColorAdjust: 'exact',
        WebkitPrintColorAdjust: 'exact',
      }}
    >
      {/* Top Black Magnetic Stripe */}
      <div className="relative z-10 w-full rounded-sm flex items-center justify-between px-[3mm] h-[8mm] bg-slate-950 text-slate-400 -m-[3mm] mb-1.5">
        <span className="font-mono text-[7px] tracking-widest text-slate-400">
          AH-MED-SECURE-MAGNETIC-TRACK-2026
        </span>
        <span className="font-mono text-[7px] text-amber-400">ENCRYPTED</span>
      </div>

      {/* Middle Grid: Critical Alerts & High-Res Scannable QR Code */}
      <div className="relative z-10 grid grid-cols-12 gap-2 items-center my-auto">
        {/* Left Col: High Alert Medical Warnings (8 cols) */}
        <div className="col-span-8 space-y-1.5 text-[8.5px]">
          {/* Critical Drug Allergies Warning Box */}
          <div className="p-1.5 rounded-md border bg-red-50 border-red-500 text-slate-900">
            <div className="flex items-center gap-1 text-red-600 font-black text-[7.5px] uppercase tracking-wider">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>CRITICAL DRUG ALLERGIES (ঔষধে অ্যালার্জি):</span>
            </div>
            <strong className="block text-red-700 font-black text-[8.5px] mt-0.5 leading-tight">
              {cardData.allergies || 'NO KNOWN SEVERE DRUG ALLERGIES'}
            </strong>
          </div>

          {/* Chronic Conditions & Routine Medications */}
          <div className="p-1.5 rounded-md border bg-slate-50 border-slate-300 text-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[7px] uppercase font-bold text-slate-500">
                CHRONIC ILLNESS:
              </span>
              <strong className="truncate max-w-[140px] text-[8px]">
                {cardData.chronicConditions || 'None reported'}
              </strong>
            </div>

            <div className="flex items-center justify-between mt-1 pt-1 border-t border-slate-200">
              <span className="text-[7px] uppercase font-bold text-slate-500">
                MEDICATIONS:
              </span>
              <strong className="truncate max-w-[140px] text-[8px]">
                {cardData.currentMedications || 'None'}
              </strong>
            </div>
          </div>

          {/* Hospital Preference */}
          <div className="text-[7.5px] leading-tight truncate">
            <span className="font-bold text-slate-500">HOSPITAL: </span>
            <span className="font-semibold text-slate-900">
              {cardData.hospitalPreference || 'Dhaka Medical College Hospital / Square Hospital'}
            </span>
          </div>
        </div>

        {/* Right Col: High-Res Scannable QR Code (4 cols) */}
        <div className="col-span-4 flex flex-col items-center justify-center text-center">
          <div className="p-1 rounded-lg border bg-white border-slate-900 flex flex-col items-center justify-center shadow-md">
            {qrCodeUrl ? (
              <img
                src={qrCodeUrl}
                alt="Emergency Live Scan QR"
                className="w-16 h-16 object-contain rounded"
              />
            ) : (
              <div className="w-16 h-16 bg-slate-200 animate-pulse rounded" />
            )}
            <span className="text-[6.5px] font-black text-slate-950 uppercase tracking-tighter mt-0.5">
              SCAN WITH PHONE
            </span>
          </div>
          <span className="text-[6.5px] mt-0.5 font-bold text-slate-600">
            Live Cloud Data
          </span>
        </div>
      </div>

      {/* Signature Strip & Emergency Helplines */}
      <div className="relative z-10 pt-1.5 border-t border-slate-300 text-slate-700 flex items-center justify-between text-[7.5px] mt-auto">
        {/* Signature Box */}
        <div className="flex items-center gap-1.5">
          <div className="w-24 h-4 bg-white border border-slate-400 rounded-xs flex items-center px-1 shadow-inner">
            <span className="font-serif italic text-[7px] text-slate-600 tracking-wider">
              Swapon Barman
            </span>
          </div>
          <span className="text-[6.5px] uppercase font-bold text-slate-500">
            HOLDER SIGNATURE
          </span>
        </div>

        {/* Helplines */}
        <div className="flex items-center gap-1.5 font-bold text-red-600">
          <span>EMERGENCY: 999</span>
          <span>•</span>
          <span>AMBULANCE: 199</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dedicated Printable Sheet (Mounted into document.body via createPortal)
// ---------------------------------------------------------------------------
function PrintableMedicalCardSheet({
  cardData,
  user,
  qrCodeUrl,
}: {
  cardData: MedicalIdData;
  user: UserSession;
  qrCodeUrl: string;
}) {
  return (
    <div
      id="printable-medical-card-sheet"
      className="hidden print:block w-full max-w-[210mm] mx-auto bg-white pt-6"
    >
      {/* Exclusively the Front & Back ID Card without any extra text, guidelines, or borders */}
      <div className="flex flex-row items-center justify-center gap-6 flex-wrap">
        <MedicalCardFront cardData={cardData} user={user} />
        <MedicalCardBack cardData={cardData} user={user} qrCodeUrl={qrCodeUrl} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Modal Component
// ---------------------------------------------------------------------------
export default function DigitalMedicalIdModal({ user, isOpen, onClose, onUpdated }: Props) {
  const [activeTab, setActiveTab] = useState<'edit' | 'qr'>('edit');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [cardData, setCardData] = useState<MedicalIdData>({
    bloodGroup: 'O+',
    dateOfBirth: '1998-05-14',
    gender: 'Male',
    weight: '68 kg',
    height: '5 ft 8 in',
    allergies: 'Penicillin (Mild hives), Dust allergy',
    chronicConditions: 'Hypertension (Controlled)',
    currentMedications: 'Ace 500mg (as needed)',
    emergencyNotes: 'In emergency: Check blood pressure first. Allergic to Penicillin.',
    organDonor: true,
    primaryContactName: 'Sharif Barman',
    primaryContactRelation: 'Brother / Guardian',
    primaryContactPhone: '+880 1712-345678',
    secondaryContactName: 'Kayes Ahmed',
    secondaryContactRelation: 'Friend',
    secondaryContactPhone: '+880 1721-945460',
    hospitalPreference: 'Dhaka Medical College Hospital / Square Hospital',
  });

  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [networkUrls, setNetworkUrls] = useState<{ tunnel: string; localWifi: string; recommended: string }>({
    tunnel: 'https://brilliant-citation-genetic-portions.trycloudflare.com',
    localWifi: 'http://192.168.0.107:3000',
    recommended: 'https://brilliant-citation-genetic-portions.trycloudflare.com',
  });

  const [form, setForm] = useState<MedicalIdData>({ ...cardData });

  useEffect(() => {
    setMounted(true);
  }, []);

  const getEffectiveBaseUrl = (urls = networkUrls) => {
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return window.location.origin;
    }
    return urls.tunnel || urls.recommended || 'https://brilliant-citation-genetic-portions.trycloudflare.com';
  };

  const generateQrCode = async (targetUserId?: string, urls = networkUrls) => {
    try {
      const uid = targetUserId || user?.id;
      if (!uid) return;
      const baseUrl = getEffectiveBaseUrl(urls);
      const scanUrl = `${baseUrl}/medical-id/${uid}`;

      try {
        const svg = await QRCode.toString(scanUrl, {
          type: 'svg',
          margin: 1,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });
        if (svg) {
          const svgDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
          setQrCodeUrl(svgDataUrl);
          return;
        }
      } catch (svgErr) {
        console.warn('SVG QR generation fallback:', svgErr);
      }

      try {
        const qrDataUrl = await QRCode.toDataURL(scanUrl, {
          width: 320,
          margin: 1,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });
        if (qrDataUrl) {
          setQrCodeUrl(qrDataUrl);
          return;
        }
      } catch (pngErr) {
        console.warn('PNG QR generation fallback:', pngErr);
      }

      setQrCodeUrl(`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=4&data=${encodeURIComponent(scanUrl)}`);
    } catch (err) {
      console.error('QR code generation failed:', err);
      const baseUrl = getEffectiveBaseUrl(urls);
      const fallbackUrl = `${baseUrl}/medical-id/${user?.id || ''}`;
      setQrCodeUrl(`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=4&data=${encodeURIComponent(fallbackUrl)}`);
    }
  };

  const fetchCardData = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/medical-id');
      if (res.ok) {
        const json = await res.json();
        if (json.card) {
          setCardData(json.card);
          setForm(json.card);
        }
        if (json.networkUrls) {
          setNetworkUrls(json.networkUrls);
          generateQrCode(user.id, json.networkUrls);
        }
      }
    } catch (err) {
      console.error('Error fetching medical card:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && user?.id) {
      generateQrCode(user.id);
      fetchCardData();
    }
  }, [isOpen, user?.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await fetch('/api/medical-id', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.card) {
          setCardData(json.card);
          generateQrCode(user.id, networkUrls);
        }
        setSaveSuccess(true);
        setTimeout(() => {
          setSaveSuccess(false);
        }, 2000);
        if (onUpdated) onUpdated();
      } else {
        alert('Failed to update Medical ID Card.');
      }
    } catch (err) {
      console.error('Error saving medical card:', err);
    } finally {
      setSaving(false);
    }
  };

  const copyPublicLink = () => {
    const baseUrl = getEffectiveBaseUrl();
    const scanUrl = `${baseUrl}/medical-id/${user.id}`;
    navigator.clipboard.writeText(scanUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* 1. Dedicated print sheet mounted directly to document.body */}
      {mounted &&
        createPortal(
          <PrintableMedicalCardSheet
            cardData={cardData}
            user={user}
            qrCodeUrl={qrCodeUrl}
          />,
          document.body
        )}

      {/* 2. Modal Overlay: Marked with "no-print" so print engine hides it completely */}
      <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-fade-in">
        <div className="relative w-full max-w-2xl bg-[#09152b] border border-cyan-500/30 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          {/* Top Header */}
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-900/60 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center shrink-0">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <span>ডিজিটাল মেডিকেল আইডি ও জরুরি তথ্য</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    Emergency ID
                  </span>
                </h2>
                <p className="text-xs text-slate-400">
                  আপনার জীবনরক্ষাকারী মেডিকেল তথ্য পূরণ করুন এবং ফিজিক্যাল আইডি কার্ড প্রিন্ট করুন
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center border-b border-white/10 px-6 bg-slate-900/40 text-xs font-bold shrink-0">
            <button
              onClick={() => setActiveTab('edit')}
              className={`py-3 px-4 border-b-2 flex items-center gap-2 transition-colors ${
                activeTab === 'edit'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Edit3 className="w-4 h-4" />
              <span>আইডি কার্ড তথ্য ফরম ও প্রিন্ট (Information & Print)</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('qr');
                if (user?.id) generateQrCode(user.id);
              }}
              className={`py-3 px-4 border-b-2 flex items-center gap-2 transition-colors ${
                activeTab === 'qr'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <QrCode className="w-4 h-4" />
              <span>লাইভ কিউআর কোড (Live Scan)</span>
            </button>
          </div>

          {/* Content Area */}
          <div className="p-6 overflow-y-auto space-y-6">
            {/* ================= TAB 1: EDIT FORM & DIRECT PRINT ================= */}
            {activeTab === 'edit' && (
              <form onSubmit={handleSave} className="space-y-5">
                {/* Top Quick Actions Bar */}
                <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 flex items-center justify-center font-black text-sm shrink-0">
                      {cardData.bloodGroup}
                    </div>
                    <div>
                      <strong className="text-white text-sm block leading-tight">{user.name}</strong>
                      <span className="text-[11px] text-slate-400">
                        জরুরি অভিভাবক: {cardData.primaryContactName || 'Sharif Barman'} ({cardData.primaryContactPhone || '+880 1712-345678'})
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-xs transition-all shadow-md shadow-rose-600/30"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>কার্ড প্রিন্ট / প্রিভিউ দেখুন</span>
                  </button>
                </div>

                {saveSuccess && (
                  <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>মেডিকেল আইডি কার্ডের তথ্য সফলভাবে ডাটাবেজে সংরক্ষিত হয়েছে!</span>
                  </div>
                )}

                {/* Form Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {/* Blood Group */}
                  <div>
                    <label className="block text-slate-300 font-bold mb-1.5">
                      রক্তের গ্রুপ (Blood Group) *
                    </label>
                    <select
                      value={form.bloodGroup}
                      onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold focus:outline-none focus:border-cyan-400"
                      required
                    >
                      <option value="A+">A Positive (A+)</option>
                      <option value="A-">A Negative (A-)</option>
                      <option value="B+">B Positive (B+)</option>
                      <option value="B-">B Negative (B-)</option>
                      <option value="AB+">AB Positive (AB+)</option>
                      <option value="AB-">AB Negative (AB-)</option>
                      <option value="O+">O Positive (O+)</option>
                      <option value="O-">O Negative (O-)</option>
                    </select>
                  </div>

                  {/* Organ Donor Toggle */}
                  <div>
                    <label className="block text-slate-300 font-bold mb-1.5">
                      অঙ্গদান সম্মতি (Organ Donor)
                    </label>
                    <select
                      value={form.organDonor ? 'true' : 'false'}
                      onChange={(e) => setForm({ ...form, organDonor: e.target.value === 'true' })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold focus:outline-none focus:border-cyan-400"
                    >
                      <option value="true">হ্যাঁ, আমি অঙ্গদানে সম্মত (Registered Organ Donor)</option>
                      <option value="false">না (Opt Out)</option>
                    </select>
                  </div>

                  {/* Date of Birth */}
                  <div>
                    <label className="block text-slate-300 font-bold mb-1.5">
                      জন্ম তারিখ (Date of Birth)
                    </label>
                    <input
                      type="date"
                      value={form.dateOfBirth || ''}
                      onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  {/* Gender */}
                  <div>
                    <label className="block text-slate-300 font-bold mb-1.5">লিঙ্গ (Gender)</label>
                    <select
                      value={form.gender || 'Male'}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white font-bold focus:outline-none focus:border-cyan-400"
                    >
                      <option value="Male">পুরুষ (Male)</option>
                      <option value="Female">মহিলা (Female)</option>
                      <option value="Other">অন্যান্য (Other)</option>
                    </select>
                  </div>

                  {/* Weight & Height */}
                  <div>
                    <label className="block text-slate-300 font-bold mb-1.5">ওজন (Weight)</label>
                    <input
                      type="text"
                      value={form.weight || ''}
                      onChange={(e) => setForm({ ...form, weight: e.target.value })}
                      placeholder="e.g. 68 kg"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1.5">উচ্চতা (Height)</label>
                    <input
                      type="text"
                      value={form.height || ''}
                      onChange={(e) => setForm({ ...form, height: e.target.value })}
                      placeholder="e.g. 5 ft 8 in"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                {/* Allergies */}
                <div className="text-xs">
                  <label className="block text-amber-300 font-bold mb-1.5 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>ড্রাগ অ্যালার্জি ও ক্ষতিকর প্রতিক্রিয়া (Known Drug Allergies) *</span>
                  </label>
                  <input
                    type="text"
                    value={form.allergies || ''}
                    onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                    placeholder="e.g. Penicillin, Sulfa, Dust, Peanuts"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-amber-500/30 text-amber-100 font-semibold focus:outline-none focus:border-amber-400"
                  />
                </div>

                {/* Chronic Conditions */}
                <div className="text-xs">
                  <label className="block text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-rose-400" />
                    <span>দীর্ঘমেয়াদী অসুখ (Chronic Conditions)</span>
                  </label>
                  <input
                    type="text"
                    value={form.chronicConditions || ''}
                    onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })}
                    placeholder="e.g. Hypertension, Type 2 Diabetes, Asthma, Pacemaker"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Ongoing Medications */}
                <div className="text-xs">
                  <label className="block text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
                    <Pill className="w-3.5 h-3.5 text-cyan-400" />
                    <span>চলমান ওষুধ (Current Medications)</span>
                  </label>
                  <input
                    type="text"
                    value={form.currentMedications || ''}
                    onChange={(e) => setForm({ ...form, currentMedications: e.target.value })}
                    placeholder="e.g. Ace 500mg, Losartan 50mg"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Guardian Info */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3 text-xs">
                  <span className="font-bold text-white block">জরুরি অভিভাবকের কন্টাক্ট (Primary Guardian / ICE)</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">নাম (Name)</label>
                      <input
                        type="text"
                        value={form.primaryContactName || ''}
                        onChange={(e) => setForm({ ...form, primaryContactName: e.target.value })}
                        placeholder="e.g. Sharif Barman"
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">সম্পর্ক (Relation)</label>
                      <input
                        type="text"
                        value={form.primaryContactRelation || ''}
                        onChange={(e) => setForm({ ...form, primaryContactRelation: e.target.value })}
                        placeholder="e.g. Brother / Guardian"
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">ফোন নম্বর (Phone) *</label>
                      <input
                        type="text"
                        value={form.primaryContactPhone || ''}
                        onChange={(e) => setForm({ ...form, primaryContactPhone: e.target.value })}
                        placeholder="e.g. +880 1712-345678"
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-white font-mono"
                        required
                      />
                    </div>
                  </div>
                </div>

                {/* Hospital Preference */}
                <div className="text-xs">
                  <label className="block text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-cyan-400" />
                    <span>পছন্দের জরুরি হাসপাতাল (Preferred Emergency Hospital)</span>
                  </label>
                  <input
                    type="text"
                    value={form.hospitalPreference || ''}
                    onChange={(e) => setForm({ ...form, hospitalPreference: e.target.value })}
                    placeholder="e.g. Dhaka Medical College Hospital / Square Hospital"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Emergency Notes */}
                <div className="text-xs">
                  <label className="block text-slate-300 font-bold mb-1.5">
                    জরুরি নির্দেশনা (Paramedic Emergency Notes)
                  </label>
                  <textarea
                    rows={2}
                    value={form.emergencyNotes || ''}
                    onChange={(e) => setForm({ ...form, emergencyNotes: e.target.value })}
                    placeholder="In case of emergency: ..."
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>

                {/* Submit Action Buttons */}
                <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-white/10">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                  >
                    {saving ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'তথ্য সংরক্ষণ করুন'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-bold transition-all shadow-lg shadow-rose-600/30"
                  >
                    <Printer className="w-4 h-4" />
                    <span>কার্ড প্রিন্ট করুন (Print Card)</span>
                  </button>
                </div>
              </form>
            )}

            {/* ================= TAB 2: LIVE QR CODE ================= */}
            {activeTab === 'qr' && (
              <div className="flex flex-col items-center justify-center py-4 space-y-6 text-center">
                <div className="max-w-md space-y-2">
                  <h3 className="text-lg font-bold text-white">লাইভ স্ক্যানযোগ্য কিউআর কোড</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    রাস্তায় কোনো দুর্ঘটনা ঘটলে যে কেউ আপনার এই কিউআর কোড মোবাইল ক্যামেরা দিয়ে স্ক্যান করলেই তাৎক্ষণিক আপনার রক্তের গ্রুপ, অ্যালার্জি এবং স্বজনের ফোন নম্বর পেয়ে যাবে।
                  </p>
                </div>

                {/* Active Cloud Status Banner */}
                <div className="w-full max-w-md p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                    </span>
                    <span>গ্লোবাল লাইভ ক্লাউড কিউআর (Cloudflare SSL Active)</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                    Phone Ready
                  </span>
                </div>

                {/* QR Code Container */}
                <div className="p-5 rounded-3xl bg-white shadow-2xl border-4 border-cyan-400 flex flex-col items-center justify-center">
                  {qrCodeUrl ? (
                    <img
                      src={qrCodeUrl}
                      alt="Emergency Medical ID QR Code"
                      className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-xl"
                    />
                  ) : (
                    <div className="w-56 h-56 flex items-center justify-center text-slate-500 text-xs">
                      Generating QR Code...
                    </div>
                  )}
                  <span className="text-[11px] font-black tracking-widest text-slate-900 mt-2 uppercase">
                    AuraHealth • Scan For Emergency Aid
                  </span>
                </div>

                {/* Public Link Box */}
                <div className="w-full max-w-md p-3.5 rounded-2xl bg-slate-900/80 border border-white/10 flex items-center justify-between gap-3 text-xs">
                  <div className="truncate text-left font-mono text-cyan-300 text-[11px]">
                    {`${getEffectiveBaseUrl()}/medical-id/${user.id}`}
                  </div>
                  <button
                    onClick={copyPublicLink}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-bold flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    {copiedLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'কপি হয়েছে!' : 'লিঙ্ক কপি'}</span>
                  </button>
                </div>

                {/* Action to Print from QR tab too */}
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-bold transition-all shadow-md"
                >
                  <Printer className="w-4 h-4" />
                  <span>আইডি কার্ড প্রিন্ট / প্রিভিউ দেখুন</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
