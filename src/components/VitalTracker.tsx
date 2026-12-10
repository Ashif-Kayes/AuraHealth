'use client';

import React, { useState, useEffect } from 'react';
import {
  Heart,
  Activity,
  Droplets,
  Scale,
  Plus,
  TrendingUp,
  AlertCircle,
  Calendar,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { ActiveFamilyProfile, VitalRecordData } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import {
  appendFamilyQueryParam,
  FAMILY_PROFILE_CHANGE_EVENT,
  getActiveFamilyProfile,
} from '@/lib/family-profile';

export default function VitalTracker() {
  const [vitals, setVitals] = useState<VitalRecordData[]>([]);
  const [activeProfile, setActiveProfile] = useState<ActiveFamilyProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'BP' | 'GLUCOSE' | 'WEIGHT' | 'HEART_RATE'>('BP');
  const [loading, setLoading] = useState<boolean>(true);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [formSuccess, setFormSuccess] = useState<string>('');

  // Form states
  const [vitalType, setVitalType] = useState<string>('BP');
  const [systolic, setSystolic] = useState<string>('120');
  const [diastolic, setDiastolic] = useState<string>('80');
  const [numericValue, setNumericValue] = useState<string>('100');
  const [recordedDate, setRecordedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState<string>('');

  const fetchVitals = async (profileId?: string | null) => {
    const cacheKey = `aura_cached_vitals_${profileId || 'SELF'}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        try {
          setVitals(JSON.parse(cached));
          setLoading(false);
        } catch {}
      } else {
        setLoading(true);
      }
      const res = await fetch(appendFamilyQueryParam('/api/vitals', profileId));
      const data = await res.json();
      if (data.vitals) {
        setVitals(data.vitals);
        sessionStorage.setItem(cacheKey, JSON.stringify(data.vitals));
      }
    } catch (err) {
      console.error('Error fetching vitals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const syncAndFetch = () => {
      const prof = getActiveFamilyProfile();
      setActiveProfile(prof);
      fetchVitals(prof?.id || null);
    };
    syncAndFetch();
    window.addEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncAndFetch);
    return () => window.removeEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncAndFetch);
  }, []);

  const handleSaveVital = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    try {
      const payload: any = {
        type: vitalType,
        recordedAt: new Date(recordedDate).toISOString(),
        notes,
        familyMemberId: activeProfile?.id || null,
      };

      if (vitalType === 'BP') {
        const s = parseFloat(systolic);
        const d = parseFloat(diastolic);
        if (isNaN(s) || isNaN(d) || s <= 0 || d <= 0) {
          setFormError('Please enter valid positive numbers for Systolic and Diastolic.');
          return;
        }
        payload.systolic = s;
        payload.diastolic = d;
        payload.value = s;
        payload.unit = 'mmHg';
      } else {
        const val = parseFloat(numericValue);
        if (isNaN(val) || val <= 0) {
          setFormError('Please enter a valid positive numeric value.');
          return;
        }
        payload.value = val;
        payload.unit = vitalType === 'GLUCOSE' ? 'mg/dL' : vitalType === 'WEIGHT' ? 'kg' : 'bpm';
      }

      const res = await fetch('/api/vitals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const resData = await res.json();
      if (!res.ok) {
        setFormError(resData.error || 'Failed to save vital record');
        return;
      }

      setFormSuccess('Vital record saved successfully!');
      setTimeout(() => {
        setModalOpen(false);
        setFormSuccess('');
      }, 900);

      // Re-fetch to update trend chart in real-time
      fetchVitals(activeProfile?.id || null);
    } catch (err: any) {
      setFormError(err.message || 'Error occurred while saving vital.');
    }
  };

  // Filter vitals for currently active tab
  const filteredVitals = vitals
    .filter((v) => v.type === activeTab)
    .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime());

  // Chart formatted data
  const chartData = filteredVitals.map((v) => ({
    date: formatDate(v.recordedAt),
    value: v.value,
    systolic: v.systolic || v.value,
    diastolic: v.diastolic || 80,
    status: v.status || 'Normal',
  }));

  const latestVital = filteredVitals[filteredVitals.length - 1];

  return (
    <div className="glass-card rounded-2xl p-6 border border-white/10 dark:border-white/10 light:border-slate-200">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-white light:text-slate-900">
              Dynamic Vital Analytics
            </h2>
            {activeProfile && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                {activeProfile.name} ({activeProfile.relationship})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Recharts ভিত্তিক ইন্টারেক্টিভ গ্রাফ ও স্বাস্থ্য ট্রেন্ড লাইন (Apple Health Style).
          </p>
        </div>

        <button
          onClick={() => {
            setModalOpen(true);
            setFormError('');
          }}
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Record New Vital</span>
        </button>
      </div>

      {/* Metric Selector Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <button
          onClick={() => setActiveTab('BP')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            activeTab === 'BP'
              ? 'bg-emerald-500/15 border-emerald-500/50 shadow-md shadow-emerald-500/10'
              : 'bg-white/5 border-white/5 hover:bg-white/10'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-400">Blood Pressure</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-extrabold text-white">
            {vitals.filter((v) => v.type === 'BP').slice(-1)[0]?.systolic || 120}/
            {vitals.filter((v) => v.type === 'BP').slice(-1)[0]?.diastolic || 80}{' '}
            <span className="text-xs font-normal text-slate-400">mmHg</span>
          </div>
        </button>

        <button
          onClick={() => setActiveTab('GLUCOSE')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            activeTab === 'GLUCOSE'
              ? 'bg-cyan-500/15 border-cyan-500/50 shadow-md shadow-cyan-500/10'
              : 'bg-white/5 border-white/5 hover:bg-white/10'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-400">Blood Glucose</span>
            <Droplets className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-lg font-extrabold text-white">
            {vitals.filter((v) => v.type === 'GLUCOSE').slice(-1)[0]?.value || 104}{' '}
            <span className="text-xs font-normal text-slate-400">mg/dL</span>
          </div>
        </button>

        <button
          onClick={() => setActiveTab('WEIGHT')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            activeTab === 'WEIGHT'
              ? 'bg-emerald-500/15 border-emerald-500/50 shadow-md shadow-emerald-500/10'
              : 'bg-white/5 border-white/5 hover:bg-white/10'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-400">Body Weight</span>
            <Scale className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-extrabold text-white">
            {vitals.filter((v) => v.type === 'WEIGHT').slice(-1)[0]?.value || 74.1}{' '}
            <span className="text-xs font-normal text-slate-400">kg</span>
          </div>
        </button>

        <button
          onClick={() => setActiveTab('HEART_RATE')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            activeTab === 'HEART_RATE'
              ? 'bg-rose-500/15 border-rose-500/50 shadow-md shadow-rose-500/10'
              : 'bg-white/5 border-white/5 hover:bg-white/10'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-400">Heart Rate</span>
            <Heart className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-lg font-extrabold text-white">
            {vitals.filter((v) => v.type === 'HEART_RATE').slice(-1)[0]?.value || 72}{' '}
            <span className="text-xs font-normal text-slate-400">bpm</span>
          </div>
        </button>
      </div>

      {/* Trend Graph Area */}
      <div className="p-4 rounded-xl bg-slate-950/40 dark:bg-slate-950/60 light:bg-slate-100/80 border border-white/5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase text-slate-400">
              Chronological Trend Line ({chartData.length} Data Points)
            </span>
            {latestVital?.status && (
              <span className="px-2 py-0.5 text-[10px] rounded-full font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Latest: {latestVital.status}
              </span>
            )}
          </div>
        </div>

        <div className="h-64 w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              {activeTab === 'BP' ? (
                <LineChart data={chartData} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} domain={[60, 180]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#10b981',
                      borderRadius: '8px',
                      color: '#ffffff',
                    }}
                  />
                  <Line
                    type="monotone"
                    name="Systolic (mmHg)"
                    dataKey="systolic"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={{ fill: '#10b981', r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    name="Diastolic (mmHg)"
                    dataKey="diastolic"
                    stroke="#06b6d4"
                    strokeWidth={3}
                    dot={{ fill: '#06b6d4', r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              ) : (
                <AreaChart data={chartData} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#06b6d4',
                      borderRadius: '8px',
                      color: '#ffffff',
                    }}
                  />
                  <Area
                    type="monotone"
                    name="Value"
                    dataKey="value"
                    stroke="#06b6d4"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorVal)"
                    dot={{ fill: '#06b6d4', r: 4 }}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">
              No historical records found for this vital. Add your first measurement above.
            </div>
          )}
        </div>
      </div>

      {/* Record Vital Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-2xl glass-card border border-white/15 bg-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">Record Health Vital</h3>
            <p className="text-xs text-slate-400 mb-4">
              Enter your health metrics to update your trend charts.
            </p>

            {formError && (
              <div className="p-3 mb-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSaveVital} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Metric Category
                </label>
                <select
                  value={vitalType}
                  onChange={(e) => setVitalType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                >
                  <option value="BP">Blood Pressure (রক্তচাপ)</option>
                  <option value="GLUCOSE">Blood Glucose (গ্লুকোজ / ডায়াবেটিস)</option>
                  <option value="WEIGHT">Weight (ওজন)</option>
                  <option value="HEART_RATE">Heart Rate (হৃদকম্পন)</option>
                </select>
              </div>

              {vitalType === 'BP' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Systolic (mmHg)
                    </label>
                    <input
                      type="number"
                      value={systolic}
                      onChange={(e) => setSystolic(e.target.value)}
                      placeholder="e.g. 120"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Diastolic (mmHg)
                    </label>
                    <input
                      type="number"
                      value={diastolic}
                      onChange={(e) => setDiastolic(e.target.value)}
                      placeholder="e.g. 80"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Measurement Value (
                    {vitalType === 'GLUCOSE' ? 'mg/dL' : vitalType === 'WEIGHT' ? 'kg' : 'bpm'})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={numericValue}
                    onChange={(e) => setNumericValue(e.target.value)}
                    placeholder="Enter numeric value"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Recorded Date
                </label>
                <input
                  type="date"
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Taken after 30 mins rest"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20"
                >
                  Save Vital
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
