'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Plus, Save, Trash2, Wallet } from 'lucide-react';
import { emptyWeeklySchedule, WEEK_DAYS, WeeklySchedule } from '@/lib/doctor-schedule';
import BackButton from '@/components/BackButton';

function timeLabel(value: string) {
  const [hourText, minute] = value.split(':');
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function timeInputValue(label: string) {
  const match = label.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return '';
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hour += 12;
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

export default function DoctorProfileSettingsPage() {
  const [fee, setFee] = useState('800');
  const [schedule, setSchedule] = useState<WeeklySchedule>(emptyWeeklySchedule());
  const [draftTimes, setDraftTimes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetch('/api/doctors/profile')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to load profile settings.');
        setFee(String(data.profile.consultationFee));
        setSchedule(data.profile.schedule);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const addTime = (day: keyof WeeklySchedule) => {
    const value = draftTimes[day];
    if (!value) return;
    const label = timeLabel(value);
    setSchedule((current) => ({ ...current, [day]: Array.from(new Set([...current[day], label])).sort((a, b) => timeInputValue(a).localeCompare(timeInputValue(b))) }));
    setDraftTimes((current) => ({ ...current, [day]: '' }));
  };

  const removeTime = (day: keyof WeeklySchedule, value: string) => {
    setSchedule((current) => ({ ...current, [day]: current[day].filter((slot) => slot !== value) }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const response = await fetch('/api/doctors/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consultationFee: Number(fee), schedule }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save profile settings.');
      setFee(String(data.profile.consultationFee));
      setSchedule(data.profile.schedule);
      setSuccess('Consultation fee and weekly availability saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save profile settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <BackButton label="Back to Doctor Dashboard" href="/dashboard" />
      <header className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-emerald-500/15 text-emerald-400"><Clock className="w-6 h-6" /></div>
          <div>
            <h1 className="text-2xl font-bold text-white">Consultation Profile & Availability</h1>
            <p className="mt-1 text-xs text-slate-400">Set your consultation fee and weekly booking hours.</p>
          </div>
        </div>
      </header>

      {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300 flex items-center gap-2"><AlertCircle className="w-4 h-4" />{error}</div>}
      {success && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{success}</div>}

      {loading ? <p className="py-12 text-center text-xs text-slate-400">Loading profile settings…</p> : (
        <form onSubmit={handleSave} className="space-y-6">
          <section className="p-5 rounded-2xl glass-card border border-white/10">
            <label htmlFor="consultation-fee" className="flex items-center gap-2 text-sm font-bold text-white"><Wallet className="w-4 h-4 text-emerald-400" />Consultation Fee</label>
            <p className="mt-1 mb-3 text-[11px] text-slate-400">The current fee will be shown in Doctor Finder and applied to new bookings.</p>
            <div className="flex items-center gap-2 max-w-xs">
              <span className="text-sm font-bold text-slate-400">৳</span>
              <input id="consultation-fee" type="number" min="0" max="1000000" step="1" required value={fee} onChange={(event) => setFee(event.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500" />
              <span className="text-xs text-slate-400">BDT</span>
            </div>
          </section>

          <section className="p-5 rounded-2xl glass-card border border-white/10 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-white">Weekly Available Time Slots</h2>
              <p className="mt-1 text-[11px] text-slate-400">Add each time patients can book. Leave a day empty to make it unavailable.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {WEEK_DAYS.map((day) => (
                <div key={day} className="p-4 rounded-xl bg-slate-950/60 border border-white/5 space-y-3">
                  <h3 className="text-xs font-bold text-cyan-300">{day}</h3>
                  <div className="flex flex-wrap gap-2 min-h-7">
                    {schedule[day].length ? schedule[day].map((slot) => (
                      <span key={slot} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-200">
                        {slot}<button type="button" onClick={() => removeTime(day, slot)} aria-label={`Remove ${slot} on ${day}`} className="text-slate-400 hover:text-red-300"><Trash2 className="w-3 h-3" /></button>
                      </span>
                    )) : <span className="text-[11px] text-slate-500">No slots</span>}
                  </div>
                  <div className="flex gap-2">
                    <input type="time" value={draftTimes[day] || ''} onChange={(event) => setDraftTimes((current) => ({ ...current, [day]: event.target.value }))} className="flex-1 px-2.5 py-2 rounded-lg bg-slate-800 border border-white/10 text-white text-xs [color-scheme:dark]" aria-label={`New time slot for ${day}`} />
                    <button type="button" onClick={() => addTime(day)} disabled={!draftTimes[day]} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/20 text-cyan-200 text-xs font-semibold hover:bg-cyan-500/25 disabled:opacity-40"><Plus className="w-3.5 h-3.5" />Add</button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-bold hover:brightness-110 disabled:opacity-50"><Save className="w-4 h-4" />{saving ? 'Saving…' : 'Save Profile Settings'}</button>
          </div>
        </form>
      )}
    </main>
  );
}
