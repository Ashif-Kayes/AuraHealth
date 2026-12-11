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
  Eye,
  X,
  Phone,
  CreditCard,
  PenTool,
  FileText,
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
  const [inspectingDoc, setInspectingDoc] = useState<DoctorProfileData | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');

  const openInspectModal = async (doc: DoctorProfileData) => {
    setInspectingDoc(doc);
    setReviewNotes(doc.verificationNotes || '');
    if (doc.verificationStatus !== 'PENDING' || (!doc.certificateUrl && !doc.nidDocUrl && !doc.passportDocUrl && !doc.signatureUrl)) {
      setInspectLoading(true);
      try {
        const res = await fetch(`/api/admin/doctors?inspectId=${encodeURIComponent(doc.id)}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (res.ok && data.doctor) {
          setInspectingDoc((curr) =>
            curr && curr.id === doc.id
              ? { ...curr, ...data.doctor, user: { ...curr.user, ...data.doctor.user } }
              : curr
          );
        }
      } catch {}
      setInspectLoading(false);
    }
  };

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
        try {
          const lightDocs = (docsData.doctors as DoctorProfileData[]).map((d) => ({
            ...d,
            certificateUrl: undefined,
            nidDocUrl: undefined,
            passportDocUrl: undefined,
            signatureUrl: undefined,
          }));
          sessionStorage.setItem('aura_admin_doctors', JSON.stringify(lightDocs));
        } catch {}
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

  const handleVerify = async (docId: string, newStatus: 'VERIFIED' | 'REJECTED', customNotes?: string) => {
    // Instant optimistic update on button click
    setDoctors((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, verificationStatus: newStatus } : d))
    );
    if (inspectingDoc?.id === docId) setInspectingDoc(null);
    setStatusMessage(`Doctor profile status updated to ${newStatus}. Synchronizing...`);

    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorProfileId: docId,
          status: newStatus,
          notes: customNotes?.trim() || `Verified by Admin on ${new Date().toLocaleDateString()}`,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 sm:p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Admin Portal</h1>
          <p className="text-xs text-slate-400 mt-1">BMDC Doctor Verification & Clinic Analytics</p>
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
            pendingDoctors.map((doc) => {
              const check = doc.verificationChecklist;
              return (
              <div
                key={doc.id}
                className="p-5 rounded-xl bg-slate-950/60 border border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {doc.user?.avatar ? (
                      <img
                        src={doc.user.avatar}
                        alt={doc.user.name}
                        className="w-10 h-10 rounded-xl object-cover border border-amber-500/30 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center font-bold text-sm shrink-0">
                        {doc.user?.name?.charAt(0) || 'D'}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-white">{doc.user?.name}</h4>
                        <span className="px-2 py-0.5 text-[9px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          PENDING
                        </span>
                        {check && (
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                              check.isReadyToApprove
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            }`}
                          >
                            {check.isReadyToApprove
                              ? `Ready (${check.passedCount}/${check.totalCount})`
                              : `Incomplete (${check.passedCount}/${check.totalCount})`}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {doc.user?.email} {doc.user?.phone ? `· ${doc.user.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 space-y-0.5">
                    <div>Specialty: <strong>{doc.specialization} ({doc.department})</strong> · Experience: <strong>{doc.experienceYears} yrs</strong> · Fee: <strong>{formatCurrencyBDT(doc.consultationFee)}</strong></div>
                    <div>Degrees: {doc.degrees} • Hospital: {doc.hospital}</div>
                    <div className="text-cyan-400 font-mono">BMDC Reg Number: <strong>{doc.bmdcRegNum}</strong></div>
                  </div>

                  {check && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[
                        { ok: check.hasBmdc, label: 'BMDC Reg' },
                        { ok: check.hasCertificate, label: 'Certificate' },
                        { ok: check.hasNidOrPassport, label: 'NID / Passport' },
                        { ok: check.hasSignature, label: 'Signature' },
                        { ok: check.hasAvatar, label: 'Photo' },
                        { ok: check.hasPhone, label: 'Phone' },
                      ].map((item) => (
                        <span
                          key={item.label}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            item.ok
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                              : 'bg-rose-500/10 text-rose-300 border-rose-500/25'
                          }`}
                        >
                          {item.ok ? '✓' : '✕'} {item.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => openInspectModal(doc)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 transition-all cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Review Docs</span>
                  </button>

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
              );
            })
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
                <button
                  type="button"
                  onClick={() => openInspectModal(doc)}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
                >
                  Inspect Docs
                </button>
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

      {/* Doctor Full Credentials & Documents Inspection Modal */}
      {inspectingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-3xl rounded-3xl glass-card border border-white/15 bg-slate-900 shadow-2xl p-6 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                {inspectingDoc.user?.avatar ? (
                  <img
                    src={inspectingDoc.user.avatar}
                    alt={inspectingDoc.user.name}
                    className="w-12 h-12 rounded-2xl object-cover border border-cyan-500/40 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-black text-lg shrink-0">
                    {inspectingDoc.user?.name?.charAt(0) || 'D'}
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-extrabold text-white">{inspectingDoc.user?.name}</h3>
                  <p className="text-xs text-slate-400">
                    {inspectingDoc.specialization} ({inspectingDoc.department}) · {inspectingDoc.degrees} · BMDC: {inspectingDoc.bmdcRegNum}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectingDoc(null)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-[10px] text-slate-400">Contact</p>
                <p className="font-bold text-white truncate">{inspectingDoc.user?.email}</p>
                <p className="text-cyan-300 flex items-center gap-1 mt-0.5">
                  <Phone className="w-3 h-3" /> {inspectingDoc.user?.phone || 'Not provided'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-[10px] text-slate-400">Chamber & Fee</p>
                <p className="font-bold text-white truncate">{inspectingDoc.hospital}</p>
                <p className="text-emerald-300 font-semibold mt-0.5">
                  {inspectingDoc.experienceYears} yrs · {formatCurrencyBDT(inspectingDoc.consultationFee)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-[10px] text-slate-400">Identity Numbers</p>
                <p className="text-white">NID: {inspectingDoc.nidNumber || 'Not listed'}</p>
                <p className="text-slate-300">Passport: {inspectingDoc.passportNumber || 'Not listed'}</p>
              </div>
            </div>

            {inspectLoading ? (
              <div className="p-6 text-center text-xs text-slate-400">Loading private verification documents...</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* BMDC Certificate */}
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-300 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" /> BMDC Certificate
                    </span>
                    {inspectingDoc.certificateUrl && (
                      <a href={inspectingDoc.certificateUrl} download={`BMDC-${inspectingDoc.bmdcRegNum}`} className="text-[11px] text-emerald-300 hover:underline flex items-center gap-1">
                        Download <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {!inspectingDoc.certificateUrl ? (
                    <p className="text-rose-300">Missing BMDC certificate</p>
                  ) : inspectingDoc.certificateUrl.startsWith('data:application/pdf') ? (
                    <iframe src={inspectingDoc.certificateUrl} title="BMDC Certificate" className="w-full h-40 rounded-lg bg-white" />
                  ) : (
                    <img src={inspectingDoc.certificateUrl} alt="BMDC Certificate" className="w-full h-40 object-contain rounded-lg bg-black/30" />
                  )}
                </div>

                {/* Digital Signature */}
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <span className="font-bold text-emerald-300 flex items-center gap-1">
                    <PenTool className="w-3.5 h-3.5" /> Digital Signature
                  </span>
                  {!inspectingDoc.signatureUrl ? (
                    <p className="text-amber-300">No digital signature uploaded</p>
                  ) : (
                    <div className="h-40 rounded-lg bg-white p-3 flex items-center justify-center">
                      <img src={inspectingDoc.signatureUrl} alt="Signature" className="max-h-full max-w-full object-contain" />
                    </div>
                  )}
                </div>

                {/* NID Document */}
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-emerald-400" /> National ID (NID)
                    </span>
                    {inspectingDoc.nidDocUrl && (
                      <a href={inspectingDoc.nidDocUrl} download="doctor-nid" className="text-[11px] text-cyan-300 hover:underline">
                        Download
                      </a>
                    )}
                  </div>
                  {!inspectingDoc.nidDocUrl ? (
                    <p className="text-slate-400">{inspectingDoc.nidNumber ? `Number only: ${inspectingDoc.nidNumber}` : 'No NID file uploaded'}</p>
                  ) : inspectingDoc.nidDocUrl.startsWith('data:application/pdf') ? (
                    <iframe src={inspectingDoc.nidDocUrl} title="NID Document" className="w-full h-40 rounded-lg bg-white" />
                  ) : (
                    <img src={inspectingDoc.nidDocUrl} alt="NID Document" className="w-full h-40 object-contain rounded-lg bg-black/30" />
                  )}
                </div>

                {/* Passport Document */}
                <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-1">
                      <CreditCard className="w-3.5 h-3.5 text-cyan-400" /> Passport
                    </span>
                    {inspectingDoc.passportDocUrl && (
                      <a href={inspectingDoc.passportDocUrl} download="doctor-passport" className="text-[11px] text-cyan-300 hover:underline">
                        Download
                      </a>
                    )}
                  </div>
                  {!inspectingDoc.passportDocUrl ? (
                    <p className="text-slate-400">{inspectingDoc.passportNumber ? `Number only: ${inspectingDoc.passportNumber}` : 'No Passport file uploaded'}</p>
                  ) : inspectingDoc.passportDocUrl.startsWith('data:application/pdf') ? (
                    <iframe src={inspectingDoc.passportDocUrl} title="Passport Document" className="w-full h-40 rounded-lg bg-white" />
                  ) : (
                    <img src={inspectingDoc.passportDocUrl} alt="Passport Document" className="w-full h-40 object-contain rounded-lg bg-black/30" />
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-white/10">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Admin Verification / Rejection Note
                </label>
                <input
                  type="text"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Optional verification remark or missing document reason..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => handleVerify(inspectingDoc.id, 'REJECTED', reviewNotes)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleVerify(inspectingDoc.id, 'VERIFIED', reviewNotes)}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve & Verify</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
