'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  FileText,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import { PrescriptionMedicine } from '@/lib/types';
import BackButton from '@/components/BackButton';

function PrescriptionBuilderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const appointmentId = searchParams.get('appointmentId') || '';
  const initialPatientId = searchParams.get('patientId') || '';

  const [patientId, setPatientId] = useState(initialPatientId);
  const [patientName, setPatientName] = useState('Tanvir Hasan');
  const [diagnosis, setDiagnosis] = useState('');
  const [investigations, setInvestigations] = useState('');
  const [advice, setAdvice] = useState('');
  const [nextVisitDays, setNextVisitDays] = useState('14');

  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>([
    {
      name: 'Tab. Paracetamol',
      dosage: '500mg',
      frequency: '1+0+1',
      timing: 'After meals',
      duration: '5 days',
      notes: 'Take when fever exceeds 100°F',
    },
  ]);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If patientId not in URL, get first patient from appointments
    if (!patientId) {
      fetch('/api/appointments')
        .then((res) => res.json())
        .then((data) => {
          if (data.appointments && data.appointments.length > 0) {
            const first = data.appointments[0];
            setPatientId(first.patientId);
            setPatientName(first.patient?.name || 'Tanvir Hasan');
          }
        })
        .catch(() => {});
    }
  }, [patientId]);

  const addMedicineRow = () => {
    setMedicines([
      ...medicines,
      {
        name: '',
        dosage: '1 tablet',
        frequency: '1+0+1',
        timing: 'After meals',
        duration: '7 days',
        notes: '',
      },
    ]);
  };

  const removeMedicineRow = (index: number) => {
    if (medicines.length === 1) return;
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const updateMedicine = (index: number, field: keyof PrescriptionMedicine, value: string) => {
    const updated = [...medicines];
    updated[index][field] = value;
    setMedicines(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (!diagnosis.trim()) {
      setError('Please provide a provisional clinical diagnosis.');
      setLoading(false);
      return;
    }

    if (medicines.some((m) => !m.name.trim())) {
      setError('Please provide names for all prescribed medicines.');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId,
          appointmentId: appointmentId || undefined,
          diagnosis,
          medicines,
          investigations,
          advice,
          nextVisitDays: parseInt(nextVisitDays, 10) || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to generate e-prescription');
        return;
      }

      setSuccess('E-Prescription issued successfully and archived in patient medical vault!');
      setTimeout(() => {
        router.push('/prescriptions');
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Error creating prescription');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6 space-y-3">
        <div>
          <BackButton label="Back to Prescriptions" href="/prescriptions" />
        </div>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">
              Fast-Typing E-Prescription Builder
            </h1>
            <p className="text-xs text-slate-400">
              Prescribing for patient: <strong className="text-emerald-400">{patientName}</strong>
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-6 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3 mb-6 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Diagnosis */}
        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
            Provisional Clinical Diagnosis (বাধ্যতামূলক)
          </label>
          <input
            type="text"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="e.g. Acute Bronchitis with Mild Wheezing / Essential Hypertension"
            className="w-full px-4 py-3 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500 font-semibold"
            required
          />
        </div>

        {/* Medicines List */}
        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-serif italic text-cyan-400">Rx</span>
              <h3 className="text-sm font-bold text-white">Prescribed Medicines</h3>
            </div>

            <button
              type="button"
              onClick={addMedicineRow}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Drug</span>
            </button>
          </div>

          <div className="space-y-4">
            {medicines.map((med, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-950/60 border border-white/5 space-y-3 relative group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-400">
                    Medicine #{idx + 1}
                  </span>
                  {medicines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMedicineRow(idx)}
                      className="text-slate-500 hover:text-red-400 transition-colors"
                      title="Remove medicine"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Drug Name & Brand
                    </label>
                    <input
                      type="text"
                      value={med.name}
                      onChange={(e) => updateMedicine(idx, 'name', e.target.value)}
                      placeholder="e.g. Tab. Azithromycin"
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Dosage</label>
                    <input
                      type="text"
                      value={med.dosage}
                      onChange={(e) => updateMedicine(idx, 'dosage', e.target.value)}
                      placeholder="e.g. 500mg"
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Frequency</label>
                    <input
                      type="text"
                      value={med.frequency}
                      onChange={(e) => updateMedicine(idx, 'frequency', e.target.value)}
                      placeholder="1+0+1"
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Meal Timing</label>
                    <input
                      type="text"
                      value={med.timing}
                      onChange={(e) => updateMedicine(idx, 'timing', e.target.value)}
                      placeholder="After meal"
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Duration</label>
                    <input
                      type="text"
                      value={med.duration}
                      onChange={(e) => updateMedicine(idx, 'duration', e.target.value)}
                      placeholder="7 Days"
                      className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Special Instructions</label>
                  <input
                    type="text"
                    value={med.notes || ''}
                    onChange={(e) => updateMedicine(idx, 'notes', e.target.value)}
                    placeholder="e.g. Drink plenty of water; avoid taking on empty stomach"
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Advised Lab Investigations & General Advice */}
        <div className="p-5 rounded-2xl glass-card border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Advised Investigations (Lab Tests)
            </label>
            <textarea
              rows={3}
              value={investigations}
              onChange={(e) => setInvestigations(e.target.value)}
              placeholder="e.g. CBC, Serum Creatinine, Chest X-Ray P/A view"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              General Advice & Lifestyle Modifications
            </label>
            <textarea
              rows={3}
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              placeholder="e.g. Salt restriction, daily 30-minute light walking, adequate sleep"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Follow-up Days */}
        <div className="p-5 rounded-2xl glass-card border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-white block">Next Follow-Up Consultation</span>
            <span className="text-[11px] text-slate-400">Suggest after how many days the patient should consult again</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              value={nextVisitDays}
              onChange={(e) => setNextVisitDays(e.target.value)}
              min="1"
              className="w-20 px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs text-center focus:outline-none focus:border-emerald-500 font-bold"
            />
            <span className="text-xs text-slate-400">Days</span>
          </div>
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href="/prescriptions"
            className="px-5 py-2.5 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl font-bold text-xs bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/25 transition-all flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{loading ? 'Issuing Prescription...' : 'Issue E-Prescription to Patient Vault'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CreatePrescriptionPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading prescription builder...</div>}>
      <PrescriptionBuilderContent />
    </Suspense>
  );
}
