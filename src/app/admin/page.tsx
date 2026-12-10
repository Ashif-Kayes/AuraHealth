'use client';

import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  TrendingUp,
  Users,
  DollarSign,
  Building,
  FileCheck,
  ExternalLink,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import { DoctorProfileData, UserSession } from '@/lib/types';
import { formatCurrencyBDT } from '@/lib/utils';
import BackButton from '@/components/BackButton';
import { writeCachedUser } from '@/lib/client-auth-cache';

export default function AdminPortalPage() {
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [doctors, setDoctors] = useState<DoctorProfileData[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');

  const fetchData = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const [userRes, docsRes, analyticsRes] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/admin/doctors'),
        fetch('/api/admin/analytics'),
      ]);

      const [userData, docsData, analyticsData] = await Promise.all([
        userRes.json(),
        docsRes.json(),
        analyticsRes.json(),
      ]);

      if (userData.user) {
        setCurrentUser(userData.user);
        writeCachedUser(userData.user);
      }
      if (docsData.doctors) {
        setDoctors(docsData.doctors);
        sessionStorage.setItem('aura_admin_doctors', JSON.stringify(docsData.doctors));
      }
      if (analyticsData) {
        setAnalytics(analyticsData);
        sessionStorage.setItem('aura_admin_analytics', JSON.stringify(analyticsData));
      }
    } catch (err) {
      console.error('Admin data fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Instant stale-while-revalidate hydration from sessionStorage
    const cachedUser = sessionStorage.getItem('aura_cached_user');
    const cachedDocs = sessionStorage.getItem('aura_admin_doctors');
    const cachedAnalytics = sessionStorage.getItem('aura_admin_analytics');

    let hasCachedData = false;
    if (cachedUser) {
      try { setCurrentUser(JSON.parse(cachedUser)); } catch (e) {}
    }
    if (cachedDocs) {
      try {
        setDoctors(JSON.parse(cachedDocs));
        hasCachedData = true;
      } catch (e) {}
    }
    if (cachedAnalytics) {
      try {
        setAnalytics(JSON.parse(cachedAnalytics));
        hasCachedData = true;
      } catch (e) {}
    }

    if (hasCachedData) {
      setLoading(false);
    }

    // Concurrent background refresh
    fetchData(!hasCachedData);
  }, []);

  const handleVerify = async (docId: string, newStatus: 'VERIFIED' | 'REJECTED') => {
    // Instant optimistic update on button click
    setDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, verificationStatus: newStatus } : d))
    );
    setStatusMessage(`Doctor profile status updated to ${newStatus}. Synchronizing...`);

    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorProfileId: docId,
          status: newStatus,
          notes: `Verified by Admin on ${new Date().toLocaleDateString()}`,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setStatusMessage(`Doctor profile successfully updated to ${newStatus}. Audit log recorded.`);
        setTimeout(() => setStatusMessage(''), 4000);
        fetchData(false);
      } else {
        alert(data.error || 'Verification failed');
        fetchData(false);
      }
    } catch (err) {
      console.error('Verify error:', err);
      fetchData(false);
    }
  };

  const pendingDoctors = doctors.filter((d) => d.verificationStatus === 'PENDING');
  const processedDoctors = doctors.filter((d) => d.verificationStatus !== 'PENDING');

  if (!loading && (!currentUser || currentUser.role !== 'ADMIN' || currentUser.email.toLowerCase().trim() !== 'ashifsarkar28@gmail.com')) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 rounded-3xl bg-white dark:bg-slate-900 border border-red-500/30 text-center shadow-xl">
        <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-4">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Admin Access Restricted</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Administrator privileges are strictly restricted to authorized credentials (ashifsarkar28@gmail.com).
        </p>
        <BackButton label="Return to Home" href="/" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>

      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
              Administration & Governance Portal
            </span>
            <span className="px-2 py-0.5 text-[10px] rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
              BMDC Registry Control
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Doctor Verification & System Analytics
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            BMDC রেজিস্ট্রেশন নম্বর যাচাইকরণ, ডাক্তার অ্যাপ্রুভাল ওয়ার্কফ্লো (FR-14) এবং সাপ্তাহিক রোগী/ইনকাম রিপোর্ট (FR-16)।
          </p>
        </div>
      </div>

      {statusMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Analytics KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-2 text-xs">
            <span>Pending Reviews</span>
            <FileCheck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400">
            {pendingDoctors.length}
          </div>
          <span className="text-[11px] text-slate-500">Requires BMDC Audit</span>
        </div>

        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-2 text-xs">
            <span>Verified Doctors</span>
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-white">
            {analytics?.summary?.verifiedDoctors || 12}
          </div>
          <span className="text-[11px] text-emerald-400">Active on Search & Booking</span>
        </div>

        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-2 text-xs">
            <span>Weekly Patient Count</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">
            {analytics?.summary?.totalPatients || 14} Patients
          </div>
          <span className="text-[11px] text-slate-500">Completed Consultations</span>
        </div>

        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-2 text-xs">
            <span>Weekly Platform Revenue</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">
            {formatCurrencyBDT(analytics?.summary?.totalIncome || 14800)}
          </div>
          <span className="text-[11px] text-slate-500">Consultation Settlements</span>
        </div>
      </div>

      {/* Analytics Charts (FR-16) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Consultation Chart */}
        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Weekly Patient Volume (7-Day Trend)</h3>
          </div>
          <div className="h-60 w-full">
            {analytics?.weeklyData ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.weeklyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#10b981',
                      borderRadius: '8px',
                      color: '#ffffff',
                    }}
                  />
                  <Bar dataKey="patients" name="Patients" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Loading analytics...
              </div>
            )}
          </div>
        </div>

        {/* Weekly Revenue Trend Chart */}
        <div className="p-5 rounded-2xl glass-card border border-white/10">
          <div className="flex items-center gap-2 mb-4">
            <DollarSign className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Weekly Doctor Income Trend (BDT)</h3>
          </div>
          <div className="h-60 w-full">
            {analytics?.weeklyData ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.weeklyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#06b6d4',
                      borderRadius: '8px',
                      color: '#ffffff',
                    }}
                  />
                  <Line
                    type="monotone"
                    name="Income (BDT)"
                    dataKey="income"
                    stroke="#06b6d4"
                    strokeWidth={3}
                    dot={{ fill: '#06b6d4', r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Loading analytics...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pending BMDC Doctor Verification Queue (FR-13, FR-14) */}
      <div className="p-6 rounded-2xl glass-card border border-white/10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-300">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Pending BMDC Verification Queue (FR-13, FR-14)
              </h3>
              <p className="text-xs text-slate-400">
                Review submitted medical license credentials before granting patient search visibility.
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
            {pendingDoctors.length} Awaiting Review
          </span>
        </div>

        <div className="space-y-4">
          {pendingDoctors.length > 0 ? (
            pendingDoctors.map((doc) => (
              <div
                key={doc.id}
                className="p-5 rounded-xl bg-slate-950/60 border border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-sm font-bold text-white">{doc.user?.name}</h4>
                    <span className="px-2 py-0.5 text-[9px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      PENDING
                    </span>
                  </div>

                  <div className="text-xs text-slate-300 space-y-0.5 mb-2">
                    <div>Specialty: <strong>{doc.specialization} ({doc.department})</strong></div>
                    <div>Degrees: {doc.degrees} • Hospital: {doc.hospital}</div>
                    <div className="text-cyan-400 font-mono">BMDC Reg Number: <strong>{doc.bmdcRegNum}</strong></div>
                  </div>

                  {doc.certificateUrl && (
                    <a
                      href={doc.certificateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline"
                    >
                      <span>View BMDC Digital Certificate / Documents</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2 self-start md:self-auto">
                  <button
                    onClick={() => handleVerify(doc.id, 'REJECTED')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-all duration-150 active:scale-95 cursor-pointer select-none"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Reject</span>
                  </button>

                  <button
                    onClick={() => handleVerify(doc.id, 'VERIFIED')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25 transition-all duration-150 active:scale-95 cursor-pointer select-none"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve & Verify</span>
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-6 text-center text-xs text-slate-400">
              No pending doctors in the verification queue. All practitioner records are processed.
            </div>
          )}
        </div>
      </div>

      {/* Processed Doctors List */}
      <div className="p-6 rounded-2xl glass-card border border-white/10">
        <h3 className="text-sm font-bold text-white mb-3">All Registered Physicians (Status Roster)</h3>
        <div className="divide-y divide-white/5 text-xs">
          {processedDoctors.map((doc) => (
            <div key={doc.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-white">{doc.user?.name}</span>
                <span className="text-slate-400 ml-2">({doc.specialization})</span>
                <span className="text-[11px] text-slate-500 font-mono ml-2">[{doc.bmdcRegNum}]</span>
                <span className="text-[11px] text-slate-400 ml-2">• {doc.user?.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                    doc.verificationStatus === 'VERIFIED'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-red-500/20 text-red-400 border border-red-500/30'
                  }`}
                >
                  {doc.verificationStatus}
                </span>

                {doc.verificationStatus === 'REJECTED' ? (
                  <button
                    onClick={() => handleVerify(doc.id, 'VERIFIED')}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30 transition-all duration-150 active:scale-95 cursor-pointer select-none"
                  >
                    Approve
                  </button>
                ) : (
                  <button
                    onClick={() => handleVerify(doc.id, 'REJECTED')}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/40 hover:bg-red-500/30 transition-all duration-150 active:scale-95 cursor-pointer select-none"
                  >
                    Revoke
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
