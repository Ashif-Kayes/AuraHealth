'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  Calendar,
  User,
  Stethoscope,
  Plus,
  Eye,
  ShieldCheck,
  Pill,
  CheckCircle2,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import PrescriptionPdfModal from '@/components/PrescriptionPdfModal';
import { PrescriptionData, UserSession } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import BackButton from '@/components/BackButton';

export default function PrescriptionsPage() {
  const [prescriptions, setPrescriptions] = useState<PrescriptionData[]>([]);
  const [user, setUser] = useState<UserSession | null>(null);
  const [selectedPrescription, setSelectedPrescription] = useState<PrescriptionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string>('');

  const handleSyncToPillBox = async (prescriptionId: string) => {
    try {
      setSyncingId(prescriptionId);
      const res = await fetch('/api/routine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prescriptionId }),
      });
      const data = await res.json();
      if (res.ok) {
        setSyncMessage(`প্রেসক্রিপশনের ${data.count || ''} টি ঔষধ সফলভাবে পিল-বক্স রুটিনে যুক্ত করা হয়েছে!`);
        setTimeout(() => setSyncMessage(''), 6000);
      } else {
        alert(data.error || 'Failed to add medicines to Pill-Box');
      }
    } catch (err) {
      console.error('Sync error:', err);
      alert('Network error while adding to Pill-Box');
    } finally {
      setSyncingId(null);
    }
  };

  useEffect(() => {
    // Instant stale-while-revalidate hydration
    const cachedUser = sessionStorage.getItem('aura_cached_user');
    const cachedRx = sessionStorage.getItem('aura_cached_prescriptions');
    if (cachedUser) {
      try { setUser(JSON.parse(cachedUser)); } catch (e) {}
    }
    if (cachedRx) {
      try {
        setPrescriptions(JSON.parse(cachedRx));
        setLoading(false);
      } catch (e) {}
    }

    // Parallel background fetch
    Promise.all([fetch('/api/auth/me'), fetch('/api/prescriptions')])
      .then(async ([userRes, rxRes]) => {
        const [userData, rxData] = await Promise.all([userRes.json(), rxRes.json()]);
        if (userData.user) {
          setUser(userData.user);
          sessionStorage.setItem('aura_cached_user', JSON.stringify(userData.user));
        }
        if (rxData.prescriptions) {
          setPrescriptions(rxData.prescriptions);
          sessionStorage.setItem('aura_cached_prescriptions', JSON.stringify(rxData.prescriptions));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              E-Prescription Vault
            </span>
            <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">
              PDF Generator
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Digital Prescriptions (ই-প্রেসক্রিপশন)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            ডাক্তার কর্তৃক প্রেরিত সমস্ত প্রেসক্রিপশন দেখুন এবং যেকোনো সময় অফিসিয়াল PDF ডাউনলোড করুন।
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
          <Link
            href="/pharmacy"
            prefetch={true}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-emerald-500 hover:text-slate-950 text-white transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
            <span>E-Pharmacy & Generic Meds (ফার্মেসি)</span>
          </Link>

          {user?.role === 'DOCTOR' && (
            <Link
              href="/prescriptions/create"
              prefetch={true}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Write New E-Prescription</span>
            </Link>
          )}
        </div>
      </div>

      {syncMessage && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            <span>{syncMessage}</span>
          </div>
          <Link
            href="/routine"
            prefetch={true}
            className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400 transition-all active:scale-95 cursor-pointer shrink-0"
          >
            Go to Pill-Box Routine →
          </Link>
        </div>
      )}

      {/* Prescriptions List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {prescriptions.length > 0 ? (
          prescriptions.map((rx) => {
            const doctorName =
              rx.doctor?.user?.name || rx.doctor?.specialization || 'Consultant Physician';

            let medsCount = 0;
            try {
              const meds = typeof rx.medicines === 'string' ? JSON.parse(rx.medicines) : rx.medicines;
              medsCount = meds.length;
            } catch (e) {
              medsCount = 1;
            }

            return (
              <div
                key={rx.id}
                className="p-6 rounded-2xl glass-card glass-card-hover border border-white/10 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-bold text-white">{doctorName}</h3>
                          <ShieldCheck className="w-4 h-4 text-cyan-400" />
                        </div>
                        <span className="text-xs text-slate-400">
                          {rx.doctor?.degrees || 'MBBS, FCPS'}
                        </span>
                        <span className="text-[10px] text-emerald-400 font-mono block">
                          BMDC: {rx.doctor?.bmdcRegNum}
                        </span>
                      </div>
                    </div>

                    <div className="text-right text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        <span>{formatDate(rx.createdAt)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 my-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block mb-0.5">
                      Diagnosis:
                    </span>
                    <p className="text-xs font-semibold text-white">{rx.diagnosis}</p>
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      Prescribed Medicines: <strong className="text-slate-200">{medsCount} Items</strong>
                    </span>
                  </div>

                  {rx.advice && (
                    <p className="text-xs text-slate-400 italic mb-4 line-clamp-2">
                      Advice: &ldquo;{rx.advice}&rdquo;
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center justify-end gap-2 flex-wrap">
                  {user?.role === 'PATIENT' && (
                    <>
                      <Link
                        href={`/pharmacy?rxId=${rx.id}`}
                        prefetch={true}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 transition-all shadow-md shadow-emerald-500/20 active:scale-95 cursor-pointer"
                        title="Order these prescribed medicines directly for 24h home delivery"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Order Medicines (ঔষধ হোম ডেলিভারি)</span>
                      </Link>

                      <button
                        onClick={() => handleSyncToPillBox(rx.id)}
                        disabled={syncingId === rx.id}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
                        title="Add these prescribed medicines directly to your daily Pill-Box routine"
                      >
                        <Pill className="w-3.5 h-3.5" />
                        <span>{syncingId === rx.id ? 'Adding...' : 'Add to Pill-Box'}</span>
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setSelectedPrescription(rx)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-emerald-500 hover:text-slate-950 text-white transition-all shadow-sm"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View & Download PDF</span>
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-12 text-center text-xs text-slate-500">
            No e-prescriptions found. When a doctor completes a consultation and issues a prescription, it will appear here.
          </div>
        )}
      </div>

      {/* PDF Modal (FR-11) */}
      {selectedPrescription && (
        <PrescriptionPdfModal
          prescription={selectedPrescription}
          onClose={() => setSelectedPrescription(null)}
        />
      )}
    </div>
  );
}
