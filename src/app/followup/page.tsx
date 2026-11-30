'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  MessageSquare,
  Bot,
  User,
  ShieldCheck,
  Clock,
  Calendar,
  Send,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Stethoscope,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Video,
  Activity,
  Heart,
  FileText,
  AlertCircle,
  RefreshCw,
  Phone,
} from 'lucide-react';
import { FollowupThreadData, FollowupMessageData, SymptomTriageData, UserSession, AppointmentData } from '@/lib/types';
import BackButton from '@/components/BackButton';

// Pre-configured symptom scenarios for instant triage test
const COMMON_TRIAGE_SCENARIOS = [
  {
    title: '🫄 পেটে তীব্র গ্যাস ও জ্বালাপোড়া',
    complaint: 'পেটের উপরিভাগে তীব্র জ্বালাপোড়া, টক ঢেঁকুর ও বমি বমি ভাব হচ্ছে। খাবার পর বুক জ্বলে।',
    symptoms: ['বুক জ্বালাপোড়া', 'পেটে অস্বস্তি', 'টক ঢেঁকুর', 'বমি ভাব'],
    severity: 'MODERATE',
    duration: '২-৩ দিন ধরে',
  },
  {
    title: '🫀 বুকে চাপ ও শ্বাসকষ্ট',
    complaint: 'বুকের মাঝখানে ভারী চাপ অনুভূত হচ্ছে, একটু হাঁটলেই হাঁপিয়ে যাই ও বুক ধড়ফড় করে।',
    symptoms: ['বুকের মাঝে চাপ', 'শ্বাসকষ্ট', 'ধড়ফড়'],
    severity: 'SEVERE',
    duration: 'আজ সকাল থেকে',
  },
  {
    title: '🧠 তীব্র মাথাব্যথা ও হাত ঝিনঝিন',
    complaint: 'একটানা তীব্র মাথাব্যথা করছে এবং মাঝে মাঝে ডান হাত-পা ঝিনঝিন বা অবশ লাগে।',
    symptoms: ['মাথাব্যথা', 'অসাড় অনুভূতি', 'মাথা ঘোরা'],
    severity: 'MODERATE',
    duration: '৪-৫ দিন ধরে',
  },
  {
    title: '🦴 হাঁটু ও কোমরে তীব্র ব্যথা',
    complaint: 'সকালে ঘুম থেকে উঠলে হাঁটু ও কোমর শক্ত হয়ে থাকে, সিড়ি দিয়ে উঠতে গেলে তীব্র ব্যথা হয়।',
    symptoms: ['হাঁটু ব্যথা', 'কোমরে টান', 'জয়েন্ট ফোলা'],
    severity: 'MODERATE',
    duration: '১ সপ্তাহের বেশি',
  },
];

const QUICK_DOSE_QUESTIONS = [
  '💊 ডাক্তার সাহেব, এই অ্যান্টিবায়োটিকটি কি ভরা পেটে খাব নাকি খালি পেটে?',
  '⚠️ ওষুধ খাওয়ার পর সামান্য গ্যাস্ট্রিকের সমস্যা ও বমি ভাব হচ্ছে, করণীয় কী?',
  '📋 নতুন টেস্ট রিপোর্টের ফলাফল এসেছে, একটু দেখে পরবর্তী ডোজ জানাবেন?',
  '⏱️ প্রেসক্রিপশনের ওষুধগুলো কি আগের নিয়মেই আরও ৭ দিন চালিয়ে যাব?',
];

export default function FollowupTriagePage() {
  const [activeTab, setActiveTab] = useState<'followup-chat' | 'symptom-triage'>('followup-chat');
  const [user, setUser] = useState<UserSession | null>(null);

  // Followup state
  const [threads, setThreads] = useState<FollowupThreadData[]>([]);
  const [selectedThread, setSelectedThread] = useState<FollowupThreadData | null>(null);
  const [messages, setMessages] = useState<FollowupMessageData[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Triage state
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [duration, setDuration] = useState('২-৩ দিন ধরে');
  const [severity, setSeverity] = useState<'MILD' | 'MODERATE' | 'SEVERE'>('MODERATE');
  const [hasRedFlags, setHasRedFlags] = useState(false);
  const [triaging, setTriaging] = useState(false);
  const [triageResult, setTriageResult] = useState<any | null>(null);

  useEffect(() => {
    // 0ms instant hydrate from cache
    const cached = sessionStorage.getItem('aura_cached_user');
    const cachedThreads = sessionStorage.getItem('aura_cached_followup_threads');

    if (cached) {
      try {
        setUser(JSON.parse(cached));
      } catch (e) {}
    }

    if (cachedThreads) {
      try {
        const ths = JSON.parse(cachedThreads);
        if (ths.length > 0) {
          setThreads(ths);
          setSelectedThread(ths[0]);
          setLoadingThreads(false);
          if (ths[0].messages && ths[0].messages.length > 0) {
            setMessages(ths[0].messages);
          }
        }
      } catch (e) {}
    }

    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) setUser(data.user);
      })
      .catch(() => {});

    // Fetch followup threads silently in background
    fetchThreads();
  }, []);

  const fetchThreads = async () => {
    try {
      if (!sessionStorage.getItem('aura_cached_followup_threads')) {
        setLoadingThreads(true);
      }
      const res = await fetch('/api/followup/threads');
      const data = await res.json();
      if (data.threads && data.threads.length > 0) {
        setThreads(data.threads);
        sessionStorage.setItem('aura_cached_followup_threads', JSON.stringify(data.threads));
        if (!selectedThread) {
          setSelectedThread(data.threads[0]);
          loadMessages(data.threads[0].id);
        }
      } else {
        // If user has appointments without thread, check and auto-create
        const appRes = await fetch('/api/appointments');
        const appData = await appRes.json();
        if (appData.appointments && appData.appointments.length > 0) {
          const firstApp = appData.appointments[0];
          const createThreadRes = await fetch('/api/followup/threads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appointmentId: firstApp.id }),
          });
          const createData = await createThreadRes.json();
          if (createData.thread) {
            setThreads([createData.thread]);
            sessionStorage.setItem('aura_cached_followup_threads', JSON.stringify([createData.thread]));
            setSelectedThread(createData.thread);
            setMessages(createData.thread.messages || []);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching threads:', err);
    } finally {
      setLoadingThreads(false);
    }
  };

  const loadMessages = async (threadId: string) => {
    try {
      const res = await fetch(`/api/followup/messages?threadId=${threadId}`);
      const data = await res.json();
      if (data.messages) {
        setMessages(data.messages);
      }
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || !selectedThread) return;

    setSendingMessage(true);
    setInputMessage('');

    // Optimistic message
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: FollowupMessageData = {
      id: tempId,
      threadId: selectedThread.id,
      senderId: user?.id || 'me',
      senderName: user?.name || 'You',
      senderRole: user?.role === 'DOCTOR' ? 'DOCTOR' : 'PATIENT',
      text,
      messageType: 'TEXT',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await fetch('/api/followup/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: selectedThread.id,
          text,
          messageType: text.includes('ডোজ') ? 'DOSE_QUERY' : 'TEXT',
        }),
      });

      const data = await res.json();
      if (data.success && data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? data.message : m))
        );
        if (data.doctorReply) {
          setTimeout(() => {
            setMessages((prev) => [...prev, data.doctorReply]);
          }, 600);
        }
      } else {
        alert(data.error || 'মেসেজ পাঠানো সম্ভব হয়নি।');
      }
    } catch (err) {
      console.error('Send message error:', err);
    } finally {
      setSendingMessage(false);
    }
  };

  // Run AI Symptom Triage
  const handleRunTriage = async (preset?: typeof COMMON_TRIAGE_SCENARIOS[0]) => {
    setTriaging(true);
    const complaint = preset ? preset.complaint : chiefComplaint;
    const symptoms = preset ? preset.symptoms : selectedSymptoms;
    const dur = preset ? preset.duration : duration;
    const sev = preset ? preset.severity : severity;

    try {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chiefComplaint: complaint,
          symptoms,
          duration: dur,
          severity: sev,
          redFlags: hasRedFlags ? ['বুকের মাঝে তীব্র চাপ', 'শ্বাসকষ্ট'] : [],
        }),
      });

      const data = await res.json();
      if (data.success && data.triage) {
        setTriageResult(data.triage);
      } else {
        alert(data.error || 'ট্রায়াজ সম্পন্ন করা সম্ভব হয়নি।');
      }
    } catch (err) {
      console.error('Triage error:', err);
    } finally {
      setTriaging(false);
    }
  };

  const applyTriageScenario = (scenario: typeof COMMON_TRIAGE_SCENARIOS[0]) => {
    setChiefComplaint(scenario.complaint);
    setSelectedSymptoms(scenario.symptoms);
    setDuration(scenario.duration);
    setSeverity(scenario.severity as any);
    handleRunTriage(scenario);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 p-6 sm:p-8 rounded-3xl glass-card border border-teal-500/30 bg-gradient-to-r from-slate-900/95 via-slate-900/90 to-cyan-950/40 relative overflow-hidden">
        <div className="relative z-10 space-y-2 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-teal-500/20 text-teal-400 border border-teal-500/30">
              Clinical Continuity & AI Triage
            </span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
              ৭ দিনের ফ্রি ফলো-আপ অন্তর্ভুক্ত
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            ডাক্তার ফলো-আপ ও এআই সিম্পটম ট্রায়াজ
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            কনসালটেশনের পর পরবর্তী ৭ দিন ডাক্তারের সাথে বিনামূল্যে সরাসরি টেক্সট চ্যাট করুন—ওষুধের ডোজ সমন্বয় বা পার্শ্বপ্রতিক্রিয়ার প্রশ্নের জন্য পুনরায় ফি লাগবে না। কোন বিশেষজ্ঞের কাছে যাওয়া প্রয়োজন তা নিশ্চিত হতে AI ট্রায়াজ সহকারী ব্যবহার করুন।
          </p>
        </div>

        {/* Quick Triage Badge */}
        <div className="shrink-0 flex flex-col gap-2 relative z-10">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">ফলো-আপ উইন্ডো</span>
              <span className="text-sm font-bold text-emerald-400 font-mono">৭ দিন ফ্রি অ্যাক্সেস</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-xl">
        <button
          onClick={() => setActiveTab('followup-chat')}
          className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
            activeTab === 'followup-chat'
              ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 shadow-lg shadow-teal-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>💬 ৭ দিনের ফ্রি ফলো-আপ চ্যাট (Post-Consultation Follow-up)</span>
          {threads.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-400 text-slate-950">
              {threads.length} সেশন
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('symptom-triage')}
          className={`flex-1 flex items-center justify-center gap-2.5 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
            activeTab === 'symptom-triage'
              ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 shadow-lg shadow-teal-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>🤖 এআই লক্ষণ যাচাইকারী (AI Medical Triage Assistant)</span>
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TAB 1: 7-DAY FREE POST-CONSULTATION FOLLOW-UP CHAT            */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'followup-chat' && (
        <div className="space-y-6">
          {threads.length === 0 ? (
            <div className="p-10 rounded-3xl glass-card border border-white/10 text-center max-w-xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center mx-auto">
                <MessageSquare className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-white">এখনও কোনো সক্রিয় ফলো-আপ চ্যাট নেই</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                কোনো ডাক্তারের সাথে ভিডিও কনসালটেশন সম্পন্ন করলে স্বয়ংক্রিয়ভাবে পরবর্তী ৭ দিন বিনামূল্যে ফলো-আপ চ্যাটের সুবিধা উন্মুক্ত হয়।
              </p>
              <Link
                href="/doctors"
                prefetch={true}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs bg-teal-500 text-slate-950 hover:bg-teal-400 shadow-lg shadow-teal-500/20 active:scale-95 cursor-pointer transition-all"
              >
                <span>ডাক্তার খুঁজুন ও কনসাল্টেশন বুক করুন</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Follow-up Sessions List */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block px-1">
                  আপনার সক্রিয় ফলো-আপ সেশনসমূহ:
                </span>

                <div className="space-y-2.5">
                  {threads.map((th) => {
                    const isSelected = selectedThread?.id === th.id;
                    const doctorName = th.doctor?.user?.name || 'Doctor';
                    const spec = th.doctor?.specialization || 'Specialist';

                    return (
                      <button
                        key={th.id}
                        onClick={() => {
                          setSelectedThread(th);
                          loadMessages(th.id);
                        }}
                        className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-teal-950/40 border-teal-500/50 shadow-lg shadow-teal-950/30'
                            : 'bg-slate-900/60 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-500 text-slate-950 font-bold text-sm flex items-center justify-center shrink-0">
                              {doctorName.charAt(0)}
                            </div>
                            <div>
                              <h4 className="text-xs font-black text-white">{doctorName}</h4>
                              <span className="text-[11px] text-teal-400 block">{spec}</span>
                            </div>
                          </div>

                          {/* Countdown Badge */}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 border ${
                              th.isActive
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : 'bg-slate-800 text-slate-500 border-slate-700'
                            }`}
                          >
                            {th.isActive ? `বাকি ${th.daysRemaining} দিন` : 'মেয়াদ শেষ'}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-400 line-clamp-1 italic">
                          {th.messages?.[0]?.text || 'কোনো মেসেজ নেই'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Live Chat Screen */}
              {selectedThread && (
                <div className="lg:col-span-2 rounded-3xl glass-card border border-white/10 bg-slate-900/90 flex flex-col h-[650px] overflow-hidden shadow-2xl">
                  {/* Chat Header */}
                  <div className="p-4 sm:p-5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-500 to-cyan-500 text-slate-950 font-black text-base flex items-center justify-center shadow-md">
                        {selectedThread.doctor?.user?.name ? selectedThread.doctor.user.name.charAt(0) : 'D'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-black text-white">
                            {selectedThread.doctor?.user?.name}
                          </h3>
                          <div title="BMDC Verified">
                            <ShieldCheck className="w-4 h-4 text-cyan-400" />
                          </div>
                        </div>
                        <p className="text-xs text-slate-400">
                          {selectedThread.doctor?.specialization} • {selectedThread.doctor?.hospital}
                        </p>
                      </div>
                    </div>

                    {/* Active Timer Pill */}
                    <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-2xl text-xs font-bold text-emerald-400 shrink-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                      <span>ফ্রি ফলো-আপ: বাকি {selectedThread.daysRemaining} দিন {selectedThread.hoursRemaining} ঘণ্টা</span>
                    </div>
                  </div>

                  {/* Messages Scroll Area */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 no-scrollbar">
                    {/* Welcome Notice */}
                    <div className="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-center text-xs text-teal-200 space-y-1">
                      <span className="font-bold block">💬 ৭ দিনের ফ্রি পোস্ট-কনসালটেশন ফলো-আপ সক্রিয় রয়েছে</span>
                      <p className="text-[11px] text-slate-400">
                        ওষুধের ডোজ সমন্বয়, খাবার নিয়মাবলী বা টেস্ট রিপোর্ট সংক্রান্ত যে কোনো জরুরি প্রশ্নের জন্য লিখুন।
                      </p>
                    </div>

                    {messages.map((msg) => {
                      const isMe = msg.senderRole === (user?.role === 'DOCTOR' ? 'DOCTOR' : 'PATIENT');
                      const isBot = msg.senderRole === 'BOT';

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                        >
                          <div className="flex items-center gap-1.5 mb-1 px-1">
                            <span className="text-[10px] font-bold text-slate-400">
                              {msg.senderName}
                            </span>
                            <span className="text-[9px] text-slate-500">
                              {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div
                            className={`p-3.5 rounded-2xl max-w-[85%] text-xs leading-relaxed ${
                              isMe
                                ? 'bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 font-semibold rounded-br-none shadow-md shadow-teal-500/20'
                                : 'bg-slate-800/90 text-slate-100 rounded-bl-none border border-white/10'
                            }`}
                          >
                            <p>{msg.text}</p>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Quick Pill Prompts for Patients */}
                  <div className="p-2 border-t border-white/5 bg-slate-950/40 overflow-x-auto no-scrollbar flex items-center gap-2">
                    {QUICK_DOSE_QUESTIONS.map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(q)}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-teal-500/20 text-slate-300 hover:text-teal-300 border border-white/10 shrink-0 transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  {/* Input Box */}
                  <div className="p-3 sm:p-4 border-t border-white/10 bg-slate-950/80">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendMessage();
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={inputMessage}
                        onChange={(e) => setInputMessage(e.target.value)}
                        placeholder="ওষুধের ডোজ বা রিপোর্ট সংক্রান্ত প্রশ্ন লিখুন..."
                        className="flex-1 bg-slate-900 border border-white/10 rounded-2xl px-4 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-teal-500"
                      />

                      <button
                        type="submit"
                        disabled={sendingMessage || !inputMessage.trim()}
                        className="p-3 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 disabled:opacity-40 transition-all cursor-pointer shadow-md"
                        title="Send Message"
                      >
                        <Send className="w-5 h-5" />
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 2: AI SYMPTOM TRIAGE ASSISTANT                            */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'symptom-triage' && (
        <div className="space-y-6">
          {/* Quick Scenario Buttons */}
          <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/70 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>পরিচিত লক্ষণ সিমুলেশন (১-ক্লিকে রোগ মূল্যায়ন ও সঠিক বিভাগ নির্বাচন)</span>
              </h3>
              <p className="text-xs text-slate-400">
                রোগীরা প্রায়ই নিশ্চিত হতে পারেন না কোন বিশেষজ্ঞের কাছে যাওয়া উচিত। নিচের যেকোনো একটি বেছে নিয়ে ট্রায়াজ পরীক্ষা করুন:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {COMMON_TRIAGE_SCENARIOS.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => applyTriageScenario(s)}
                  className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-teal-500/10 border border-white/10 hover:border-teal-500/30 text-left transition-all active:scale-95 group cursor-pointer"
                >
                  <span className="text-xs font-bold text-white group-hover:text-teal-400 transition-colors block">
                    {s.title}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-1 line-clamp-2 block">
                    {s.complaint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Symptom Input Form */}
          <div className="p-6 sm:p-8 rounded-3xl glass-card border border-white/10 bg-slate-900/60 space-y-5">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Bot className="w-5 h-5 text-teal-400" />
                <span>আপনার শারীরিক সমস্যা বা লক্ষণ বিস্তারিত লিখুন</span>
              </h2>
              <p className="text-xs text-slate-400">
                সহজ সাধারণ ভাষায় আপনার সমস্যা বর্ণনা করুন (যেমন: &quot;পেটে জ্বালা&quot;, &quot;বুকে চাপ&quot;, &quot;হাঁটুতে তীব্র ব্যথা&quot;)।
              </p>
            </div>

            <div className="space-y-4">
              <textarea
                rows={3}
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="আপনার প্রধান শারীরিক সমস্যা কী? কতদিন ধরে হচ্ছে? খাবারের পর কি বাড়ে? বিস্তারিত লিখুন..."
                className="w-full p-4 rounded-2xl bg-slate-900 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-teal-500"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    সমস্যার স্থায়িত্ব (Duration)
                  </label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="আজ সকাল থেকে">আজ সকাল থেকে</option>
                    <option value="২-৩ দিন ধরে">২-৩ দিন ধরে</option>
                    <option value="৪-৭ দিন ধরে">৪-৭ দিন ধরে</option>
                    <option value="১ সপ্তাহের বেশি">১ সপ্তাহের বেশি</option>
                    <option value="১ মাসের বেশি (দীর্ঘমেয়াদী)">১ মাসের বেশি (দীর্ঘমেয়াদী)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    তীব্রতার মাত্রা (Severity)
                  </label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="MILD">মৃদু (সহ্য করার মতো)</option>
                    <option value="MODERATE">মাঝারি (কাজে ব্যাঘাত ঘটে)</option>
                    <option value="SEVERE">তীব্র (অসহ্য ও তীব্র অস্বস্তি)</option>
                  </select>
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hasRedFlags}
                      onChange={(e) => setHasRedFlags(e.target.checked)}
                      className="w-4 h-4 rounded text-rose-500 focus:ring-0"
                    />
                    <span className="text-xs text-rose-300 font-bold">
                      বিপদচিহ্ন রয়েছে (বুকে চাপ, তীব্র শ্বাসকষ্ট বা রক্তপাত)
                    </span>
                  </label>
                </div>
              </div>

              <button
                onClick={() => handleRunTriage()}
                disabled={triaging || !chiefComplaint.trim()}
                className="w-full py-3.5 rounded-2xl font-black text-xs sm:text-sm bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-teal-500/20 active:scale-98 transition-all disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
              >
                {triaging ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>লক্ষণ মূল্যায়ন চলছে...</span>
                  </>
                ) : (
                  <>
                    <Bot className="w-5 h-5" />
                    <span>🤖 এআই লক্ষণ মূল্যায়ন ও বিশেষজ্ঞ ডাক্তার সুপারিশ করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Triage Output Card */}
          {triageResult && (
            <div className="p-6 sm:p-8 rounded-3xl glass-card border border-teal-500/40 bg-slate-900/90 space-y-6 shadow-2xl">
              {/* Triage Urgency Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
                <div>
                  <span className="text-[10px] uppercase font-extrabold tracking-wider text-teal-400 bg-teal-500/10 px-2.5 py-0.5 rounded-full border border-teal-500/20">
                    এআই ট্রায়াজ মূল্যায়ন সম্পন্ন
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-white mt-1">
                    সুপারিশকৃত বিশেষজ্ঞ বিভাগ: <span className="text-teal-400">{triageResult.recommendedDepartmentBn}</span>
                  </h3>
                </div>

                {/* Urgency Badge */}
                <div
                  className={`px-4 py-2 rounded-2xl border flex items-center gap-2 shrink-0 ${
                    triageResult.triageLevel === 'ROUTINE'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : triageResult.triageLevel === 'URGENT'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  <span className="text-xs font-black uppercase tracking-wide">
                    {triageResult.triageLevel === 'ROUTINE'
                      ? 'সাধারণ পরামর্শ (Routine Outpatient)'
                      : triageResult.triageLevel === 'URGENT'
                      ? 'দ্রুত পরামর্শ প্রয়োজন (Urgent Attention)'
                      : 'জরুরি বিপৎচিহ্ন সতর্কতা (Emergency Alert)'}
                  </span>
                </div>
              </div>

              {/* Clinical Reasoning Box */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-teal-950/40 via-slate-900 to-cyan-950/40 border border-teal-500/30 space-y-2">
                <span className="text-xs font-bold text-teal-300 uppercase tracking-wider flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-teal-400" />
                  কেন এই বিশেষজ্ঞ বিভাগের শরণাপন্ন হওয়া প্রয়োজন:
                </span>
                <p className="text-sm text-slate-200 leading-relaxed font-medium">
                  {triageResult.reasoningBn}
                </p>
              </div>

              {/* Home Care & Red Flags Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    প্রাথমিক নিরাপদ যত্ন ও করণীয় (Home Care):
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {triageResult.homeRemediesBn}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-1.5">
                  <span className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    যেসব বিপৎচিহ্ন দেখলে তাৎক্ষণিক হাসপাতালে যাবেন:
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {triageResult.redFlagsBn}
                  </p>
                </div>
              </div>

              {/* Recommended BMDC Verified Doctors in AuraHealth */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <User className="w-4 h-4 text-teal-400" />
                    <span>AuraHealth প্ল্যাটফর্মে এই বিভাগের অনুমোদিত বিশেষজ্ঞ ডাক্তারবৃন্দ:</span>
                  </h4>
                  <Link
                    href={`/doctors?department=${triageResult.recommendedDepartment}`}
                    prefetch={true}
                    className="text-xs font-bold text-teal-400 hover:text-teal-300 hover:underline flex items-center gap-1 active:opacity-75 cursor-pointer"
                  >
                    <span>সব ডাক্তার দেখুন</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {triageResult.matchedDoctors?.map((doc: any) => (
                    <div
                      key={doc.id}
                      className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-teal-500/40 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-teal-500 to-cyan-500 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">
                            {doc.name ? doc.name.charAt(0) : 'D'}
                          </div>
                          <div>
                            <div className="flex items-center gap-1">
                              <h5 className="text-xs font-black text-white">{doc.name}</h5>
                              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            </div>
                            <span className="text-[11px] text-teal-400 block font-semibold">
                              {doc.specialization}
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-400 leading-snug">
                          {doc.hospital} • {doc.degrees}
                        </p>

                        <div className="flex items-center justify-between text-xs pt-1">
                          <span className="text-slate-400 font-mono text-[10px]">BMDC: {doc.bmdcRegNum}</span>
                          <span className="font-black text-emerald-400 font-mono">৳{doc.consultationFee}</span>
                        </div>
                      </div>

                      <div className="pt-3 mt-3 border-t border-white/5">
                        <Link
                          href={`/doctors?department=${triageResult.recommendedDepartment}`}
                          prefetch={true}
                          className="w-full py-2 rounded-xl text-xs font-bold bg-teal-500 text-slate-950 hover:bg-teal-400 flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>অ্যাপয়েন্টমেন্ট বুক করুন</span>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
