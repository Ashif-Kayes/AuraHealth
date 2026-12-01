'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  UserPlus,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Sparkles,
} from 'lucide-react';
import { saveLoginEmail } from '@/lib/saved-emails';

export default function RegisterPage() {
  const router = useRouter();

  // Step state: 1 = Basic Info & Send Code, 2 = Enter Code & Create Password
  const [step, setStep] = useState<1 | 2>(1);

  // Common user fields
  const [role, setRole] = useState<'PATIENT' | 'DOCTOR'>('PATIENT');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Doctor specific fields
  const [bmdcRegNum, setBmdcRegNum] = useState('');
  const [specialization, setSpecialization] = useState('Cardiologist');
  const [department, setDepartment] = useState('Cardiology');
  const [degrees, setDegrees] = useState('MBBS, FCPS');
  const [hospital, setHospital] = useState('Dhaka Medical College & Hospital');
  const [consultationFee, setConsultationFee] = useState('1000');

  // Step 2 Verification & Password fields
  const [verificationCode, setVerificationCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP Helpers & Timers
  const [deliveredRealEmail, setDeliveredRealEmail] = useState<boolean>(true);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [codeSentMessage, setCodeSentMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [isSendingCode, setIsSendingCode] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  // Status banners
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Countdown timer for resend
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // STEP 1: Send Verification Code to Email
  const handleSendCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setSuccess('');

    if (!name.trim()) {
      setError('অনুগ্রহ করে আপনার পুরো নাম লিখুন।');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('অনুগ্রহ করে একটি সঠিক ইমেইল এড্রেস লিখুন।');
      return;
    }
    if (!phone.trim()) {
      setError('অনুগ্রহ করে মোবাইল নম্বর লিখুন।');
      return;
    }

    if (role === 'DOCTOR' && !bmdcRegNum.trim()) {
      setError('ডাক্তার অ্যাকাউন্টের জন্য BMDC রেজিস্ট্রেশন নম্বর দেওয়া আবশ্যক।');
      return;
    }

    setIsSendingCode(true);

    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          role,
          bmdcRegNum: role === 'DOCTOR' ? bmdcRegNum.trim() : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'ভেরিফিকেশন কোড পাঠাতে ব্যর্থ হয়েছে।');
        return;
      }

      setDeliveredRealEmail(data.delivered === true);
      setDevCode(data.devCode || null);
      setCodeSentMessage(data.message || 'আপনার ইমেইলে ৬-সংখ্যার ভেরিফিকেশন কোড পাঠানো হয়েছে।');
      setResendCooldown(60); // 60s cooldown
      setStep(2); // Advance to Step 2
    } catch (err: any) {
      setError('সার্ভারে যোগাযোগ করতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ চেক করুন।');
    } finally {
      setIsSendingCode(false);
    }
  };

  // STEP 2: Verify Code and Complete Registration with Password
  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!verificationCode.trim() || verificationCode.trim().length !== 6) {
      setError('অনুগ্রহ করে আপনার ইমেইলে প্রাপ্ত সঠিক ৬-সংখ্যার ভেরিফিকেশন কোডটি লিখুন।');
      return;
    }

    if (password.length < 8) {
      setError('পাসওয়ার্ড ন্যূনতম ৮ অক্ষরের হতে হবে।');
      return;
    }

    if (password !== confirmPassword) {
      setError('পাসওয়ার্ড দুটি মেলেনি। উভয় ফিল্ডে একই পাসওয়ার্ড দিন।');
      return;
    }

    setLoading(true);
    setIsVerifying(true);

    try {
      // 1. Verify code first
      const verifyRes = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: verificationCode.trim(),
        }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        setError(verifyData.error || 'ভুল ভেরিফিকেশন কোড।');
        setLoading(false);
        setIsVerifying(false);
        return;
      }

      // 2. Complete user registration
      const payload: any = {
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        role,
        verificationCode: verificationCode.trim(),
      };

      if (role === 'DOCTOR') {
        payload.bmdcRegNum = bmdcRegNum.trim();
        payload.specialization = specialization;
        payload.department = department;
        payload.degrees = degrees;
        payload.hospital = hospital;
        payload.consultationFee = parseFloat(consultationFee) || 800;
      }

      const regRes = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const regData = await regRes.json();
      if (!regRes.ok) {
        setError(regData.error || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।');
        setLoading(false);
        setIsVerifying(false);
        return;
      }

      saveLoginEmail(email.trim(), role);

      if (role === 'DOCTOR') {
        setSuccess(
          'ডাক্তার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে! আপনার BMDC প্রোফাইলটি অ্যাডমিন ভেরিফিকেশনের জন্য অপেক্ষমান। ভেরিফিকেশন সম্পন্ন হলে আপনি সাইন-ইন করতে পারবেন।'
        );
        setTimeout(() => {
          router.push('/auth/login?role=DOCTOR&registered=pending');
        }, 3500);
      } else {
        setSuccess('ইমেইল ভেরিফিকেশন ও রেজিস্ট্রেশন সফল হয়েছে! সাইন-ইন পেজে নিয়ে যাওয়া হচ্ছে...');
        setTimeout(() => {
          router.push('/auth/login?role=PATIENT&registered=success');
        }, 1800);
      }
    } catch (err: any) {
      setError(err.message || 'রেজিস্ট্রেশনের সময় ত্রুটি হয়েছে।');
    } finally {
      setLoading(false);
      setIsVerifying(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-8 sm:py-16 bg-[#f8fafc] dark:bg-[#071733] bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] text-slate-800 dark:text-slate-100 transition-colors duration-300">
      {/* Soft Ambient Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-teal-500/5 dark:bg-cyan-500/10 blur-[140px] rounded-full pointer-events-none transition-all duration-300" />

      {/* Main Registration Card */}
      <div className="w-full max-w-xl p-6 sm:p-10 rounded-3xl bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-cyan-500/30 shadow-[0_25px_60px_rgba(0,0,0,0.08)] dark:shadow-2xl dark:shadow-cyan-950/70 relative z-10 transition-all duration-300">
        {/* Header */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-white p-1.5 border-2 border-teal-500/40 dark:border-cyan-400/50 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-teal-500/10">
            <img src="/images/medical-logo-stethoscope.jpg" alt="AuraHealth" className="w-full h-full object-contain" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Create an Account
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            নিরাপদ ইমেইল ভেরিফিকেশন সহ রোগী অথবা ডাক্তারের নতুন অ্যাকাউন্ট তৈরি করুন
          </p>
        </div>

        {/* 2-Step Progress Stepper */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 mb-6">
          <div
            className={`py-2 px-3 text-center rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              step === 1
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px]">১</span>
            <span>ইমেইল ও তথ্য (Info)</span>
          </div>

          <div
            className={`py-2 px-3 text-center rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              step === 2
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 opacity-60'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-[10px]">২</span>
            <span>কোড ও পাসওয়ার্ড</span>
          </div>
        </div>

        {/* Role Toggle Selector (Only selectable in Step 1) */}
        {step === 1 && (
          <div className="grid grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 mb-6">
            <button
              type="button"
              onClick={() => setRole('PATIENT')}
              className={`py-2.5 sm:py-3 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                role === 'PATIENT'
                  ? 'bg-teal-600 text-white shadow-md shadow-teal-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Patient (রোগী)</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('DOCTOR')}
              className={`py-2.5 sm:py-3 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                role === 'DOCTOR'
                  ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Doctor (চিকিৎসক)</span>
            </button>
          </div>
        )}

        {/* Error Notification */}
        {error && (
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 text-xs sm:text-sm mb-5 shadow-sm animate-fadeIn">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* Success Notification */}
        {success && (
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-400 text-xs sm:text-sm mb-5 shadow-sm animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
            <span className="leading-relaxed">{success}</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* STEP 1: Basic Info & Email Submission */}
        {/* ============================================================ */}
        {step === 1 && (
          <form onSubmit={handleSendCode} className="space-y-4">
            <div>
              <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1">
                {role === 'DOCTOR' ? 'ডাক্তারের পুরো নাম (Doctor Full Name) *' : 'রোগীর পুরো নাম (Full Name) *'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={role === 'DOCTOR' ? 'e.g. Dr. Tanvir Hasan' : 'e.g. Ashif Kayes'}
                className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-500/20 transition-all"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  ইমেইল এড্রেস (Email Address) *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-500/20 transition-all"
                    required
                  />
                </div>
                <span className="text-[10px] text-teal-600 dark:text-cyan-400 mt-1 block">
                  🔒 এই ইমেইলে ৬-সংখ্যার ভেরিফিকেশন কোড পাঠানো হবে।
                </span>
              </div>

              <div>
                <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  মোবাইল নম্বর (Contact Phone) *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 1712-345678"
                  className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-500/20 transition-all"
                  required
                />
              </div>
            </div>

            {/* Doctor Specific Professional Credentials */}
            {role === 'DOCTOR' && (
              <div className="space-y-3.5 pt-3 border-t border-slate-200 dark:border-slate-800 animate-fadeIn">
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4" />
                  <span>BMDC Physician Clinical Profile</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      BMDC রেজিস্ট্রেশন নম্বর *
                    </label>
                    <input
                      type="text"
                      value={bmdcRegNum}
                      onChange={(e) => setBmdcRegNum(e.target.value)}
                      placeholder="e.g. BMDC-A-98765"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-mono uppercase focus:outline-none focus:border-cyan-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      বিশেষজ্ঞতা (Specialization) *
                    </label>
                    <select
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-cyan-500"
                    >
                      <option value="Cardiologist">Cardiologist (কার্ডিওলজিস্ট)</option>
                      <option value="Medicine Specialist">Medicine Specialist (মেডিসিন বিশেষজ্ঞ)</option>
                      <option value="Gastroenterologist">Gastroenterologist (গ্যাস্ট্রোএন্টারোলজিস্ট)</option>
                      <option value="Neurologist">Neurologist (নিউরো মেডিসিন)</option>
                      <option value="Pediatrician">Pediatrician (শিশু বিশেষজ্ঞ)</option>
                      <option value="Gynecologist">Gynecologist (গাইনি বিশেষজ্ঞ)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      ডিগ্রি (Degrees)
                    </label>
                    <input
                      type="text"
                      value={degrees}
                      onChange={(e) => setDegrees(e.target.value)}
                      placeholder="MBBS, FCPS"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      হাসপাতাল / চেম্বার
                    </label>
                    <input
                      type="text"
                      value={hospital}
                      onChange={(e) => setHospital(e.target.value)}
                      placeholder="DMCH / BSMMU"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      ফি (৳ BDT)
                    </label>
                    <input
                      type="number"
                      value={consultationFee}
                      onChange={(e) => setConsultationFee(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSendingCode}
              className="w-full mt-5 py-3.5 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-slate-950 font-extrabold text-sm shadow-lg shadow-teal-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSendingCode ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>ইমেইলে কোড পাঠানো হচ্ছে...</span>
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  <span>ইমেইলে ভেরিফিকেশন কোড পাঠান →</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* ============================================================ */}
        {/* STEP 2: Enter Verification Code & Create Password */}
        {/* ============================================================ */}
        {step === 2 && (
          <form onSubmit={handleCompleteRegistration} className="space-y-4 animate-fadeIn">
            {/* Target Email Notice Card */}
            {deliveredRealEmail ? (
              <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-500/30 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-500/20 dark:bg-cyan-500/20 flex items-center justify-center shrink-0 mt-0.5 text-teal-600 dark:text-cyan-400">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-cyan-400 block mb-0.5">
                        ইমেইল ইনবক্স চেক করুন (Check Email Inbox)
                      </span>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-xs">
                        আমরা <strong className="font-mono text-slate-900 dark:text-white font-bold">{email}</strong> ঠিকানায় একটি ৬-সংখ্যার ভেরিফিকেশন কোড পাঠিয়েছি। আপনার Gmail / Email ইনবক্স (বা Spam ফোল্ডার) চেক করে কোডটি নিচে লিখুন।
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-[11px] font-bold text-teal-600 dark:text-cyan-400 hover:underline shrink-0 flex items-center gap-1 mt-0.5"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>পরিবর্তন</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs space-y-2.5 animate-fadeIn">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-900 dark:text-white block font-bold">
                        জিমেইল SMTP সার্ভার পেন্ডিং (Google App Password প্রয়োজন)
                      </strong>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px] mt-0.5">
                        সরাসরি আপনার মোবাইল বা জিমেইল অ্যাপের ইনবক্সে ইমেইল পাঠাতে <code>.env.local</code> ফাইলে একটি Google App Password প্রয়োজন। টেস্টিংয়ের সুবিধার্থে আপনার ভেরিফিকেশন কোড নিচে দেওয়া হলো:
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline shrink-0 flex items-center gap-1 mt-0.5"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>পরিবর্তন</span>
                  </button>
                </div>

                {devCode && (
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">ভেরিফিকেশন কোড:</span>
                      <strong className="font-mono text-lg font-black tracking-widest text-amber-600 dark:text-amber-200">
                        {devCode}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVerificationCode(devCode)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 font-bold text-xs uppercase transition-colors"
                    >
                      Auto-Fill
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 6-Digit Code Input Field */}
            <div>
              <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                ৬-সংখ্যার ইমেইল ভেরিফিকেশন কোড (Verification Code) *
              </label>
              <div className="relative">
                <KeyRound className="w-5 h-5 absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="text"
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  autoFocus
                  className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 text-xl font-mono tracking-[0.4em] text-center font-black focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-500/20 transition-all shadow-inner"
                  required
                />
              </div>

              {/* Resend Code Action */}
              <div className="flex items-center justify-between text-xs mt-2 px-1">
                <span className="text-slate-500 dark:text-slate-400">কোড পাননি?</span>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || isSendingCode}
                  onClick={() => handleSendCode()}
                  className={`font-bold transition-colors ${
                    resendCooldown > 0
                      ? 'text-slate-400 cursor-not-allowed'
                      : 'text-teal-600 dark:text-cyan-400 hover:underline cursor-pointer'
                  }`}
                >
                  {resendCooldown > 0
                    ? `পুনরায় কোড পাঠান (${resendCooldown}s)`
                    : 'পুনরায় কোড পাঠান (Resend Code)'}
                </button>
              </div>
            </div>

            {/* Password Creation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  পাসওয়ার্ড তৈরি করুন (Password) *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full pl-4 pr-10 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-500/20 transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  কনফার্ম পাসওয়ার্ড (Confirm) *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-4 pr-10 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-cyan-400 focus:ring-2 focus:ring-teal-500/20 transition-all"
                    required
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-4 py-3.5 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-slate-950 font-extrabold text-sm shadow-lg shadow-teal-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>ভেরিফিকেশন ও অ্যাকাউন্ট তৈরি হচ্ছে...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>কোড যাচাই ও রেজিস্ট্রেশন সম্পন্ন করুন</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* Bottom Login Link */}
        <div className="text-center mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link
            href={`/auth/login?role=${role}`}
            prefetch={true}
            className="font-bold text-teal-600 dark:text-cyan-400 hover:underline active:opacity-70 cursor-pointer"
          >
            Sign In here (সাইন-ইন)
          </Link>
        </div>
      </div>
    </div>
  );
}
