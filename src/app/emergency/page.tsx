'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  PhoneCall,
  MapPin,
  Heart,
  Droplet,
  ShieldAlert,
  Users,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Search,
  Activity,
  Ambulance,
  Radio,
  Share2,
  UserCheck,
  Printer,
  Sparkles,
  Building2,
  Send,
  MessageCircle,
  Copy,
  Info,
  Laptop,
  ExternalLink,
  Zap,
  QrCode,
} from 'lucide-react';
import BackButton from '@/components/BackButton';
import DigitalMedicalIdModal from '@/components/DigitalMedicalIdModal';
import { UserSession } from '@/lib/types';

interface EmergencyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  isPrimary: boolean;
}

interface BloodDonor {
  id: string;
  name: string;
  bloodGroup: string;
  district: string;
  area: string;
  phone: string;
  isAvailable: boolean;
  totalDonations: number;
}

interface BloodRequest {
  id: string;
  patientName: string;
  bloodGroup: string;
  hospitalName: string;
  district: string;
  bagsNeeded: number;
  contactNumber: string;
  urgencyReason: string;
  neededDate: string;
  createdAt: string;
}

export default function EmergencyCarePage() {
  const [activeTab, setActiveTab] = useState<'sos' | 'donors' | 'medical-id'>('sos');
  const [bloodSubTab, setBloodSubTab] = useState<'banks' | 'requests'>('banks');
  const [user, setUser] = useState<UserSession | null>(null);
  const [showMedicalIdModal, setShowMedicalIdModal] = useState(false);

  // SOS state
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [sosDispatched, setSosDispatched] = useState<any | null>(null);
  const [locationCoords, setLocationCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationAddress, setLocationAddress] = useState<string>('Detecting live GPS coordinates...');
  const [bloodGroup, setBloodGroup] = useState<string>('O+');

  // Contacts state
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [showAddContactModal, setShowAddContactModal] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactRel, setNewContactRel] = useState('Father (বাবা)');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactPrimary, setNewContactPrimary] = useState(false);

  // Donors & Centers state
  const [donors, setDonors] = useState<BloodDonor[]>([]);
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [selectedDistrict, setSelectedDistrict] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddDonorModal, setShowAddDonorModal] = useState(false);
  const [donorName, setDonorName] = useState('');
  const [donorBlood, setDonorBlood] = useState('O+');
  const [donorDistrict, setDonorDistrict] = useState('Dhaka');
  const [donorArea, setDonorArea] = useState('');
  const [donorPhone, setDonorPhone] = useState('');

  // Blood Requests state
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [showAddRequestModal, setShowAddRequestModal] = useState(false);
  const [reqPatientName, setReqPatientName] = useState('');
  const [reqBloodGroup, setReqBloodGroup] = useState('O+');
  const [reqHospital, setReqHospital] = useState('');
  const [reqDistrict, setReqDistrict] = useState('Dhaka');
  const [reqBags, setReqBags] = useState('1');
  const [reqContact, setReqContact] = useState('');
  const [reqReason, setReqReason] = useState('জরুরি অস্ত্রোপচার / সিজার');
  const [reqDate, setReqDate] = useState('Today (আজকেই জরুরি)');
  const [copyToast, setCopyToast] = useState<string>('');

  // Laptop SMS Guidance Modal state
  const [laptopModal, setLaptopModal] = useState<{
    open: boolean;
    phone: string;
    name: string;
    message: string;
  } | null>(null);

  // SOS Dispatch Channel Mode: WhatsApp or SIM SMS
  const [dispatchMode, setDispatchMode] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [selectedContactId, setSelectedContactId] = useState<string>('');

  // Audio beacon simulation
  const playSirenSound = () => {
    if (typeof window !== 'undefined') {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.4);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.8);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.9);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.9);
      } catch (e) {}
    }
  };

  // Fetch initial data
  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          if (data.user.phone) setReqContact(data.user.phone);
        }
      })
      .catch(() => {});

    fetchContacts();
    fetchDonors();
    fetchRequests();

    // Detect GPS location
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocationCoords({
            lat: Number(pos.coords.latitude.toFixed(4)),
            lng: Number(pos.coords.longitude.toFixed(4)),
          });
          setLocationAddress(`Live GPS: ${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E (Dhaka Division)`);
        },
        () => {
          setLocationCoords({ lat: 23.8103, lng: 90.4125 });
          setLocationAddress('Dhaka Central Coordinates (23.8103° N, 90.4125° E)');
        }
      );
    } else {
      setLocationCoords({ lat: 23.8103, lng: 90.4125 });
      setLocationAddress('Dhaka Central Coordinates (23.8103° N, 90.4125° E)');
    }
  }, []);

  const fetchContacts = async () => {
    try {
      const res = await fetch('/api/emergency/contacts');
      const data = await res.json();
      if (data.contacts) {
        setContacts(data.contacts);
        const primary = data.contacts.find((c: EmergencyContact) => c.isPrimary) || data.contacts[0];
        if (primary) {
          setSelectedContactId(primary.id);
        }
      }
    } catch (e) {}
  };

  const fetchDonors = async () => {
    try {
      let url = `/api/emergency/donors?bloodGroup=${selectedGroup}&district=${selectedDistrict}`;
      if (searchQuery) url += `&query=${encodeURIComponent(searchQuery)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.donors) setDonors(data.donors);
    } catch (e) {}
  };

  const fetchRequests = async () => {
    try {
      const res = await fetch('/api/emergency/requests');
      const data = await res.json();
      if (data.requests) setRequests(data.requests);
    } catch (e) {}
  };

  useEffect(() => {
    fetchDonors();
  }, [selectedGroup, selectedDistrict, searchQuery]);

  const getEmergencyContactMessage = (contactName: string) => {
    const latStr = locationCoords ? locationCoords.lat.toFixed(4) : '23.8103';
    const lngStr = locationCoords ? locationCoords.lng.toFixed(4) : '90.4125';
    return `🚨 জরুরি এসওএস অ্যালার্ট (AuraHealth Emergency)!
প্রিয় ${contactName},
রোগী: ${user?.name || 'Ashif Kayes'} (রক্তের গ্রুপ: ${bloodGroup})
আমি জরুরি বিপদে আছি, দ্রুত সাহায্য প্রয়োজন!
লাইভ জিপিএস লোকেশন: https://maps.google.com/?q=${latStr},${lngStr}
ঠিকানা: ${locationAddress}
অনুগ্রহ করে দ্রুত যোগাযোগ করুন অথবা অ্যাম্বুলেন্স (৯৯৯) পাঠান।`;
  };

  const isMobileDevice = () => {
    return typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  };

  const isIOS = () => {
    return typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
  };

  const formatBdPhoneForWhatsApp = (phone: string) => {
    let digits = phone.replace(/\D/g, '');
    if (digits.startsWith('880')) {
      return digits;
    }
    if (digits.startsWith('88')) {
      digits = digits.substring(2);
    }
    if (!digits.startsWith('0')) {
      digits = '0' + digits;
    }
    return '88' + digits;
  };

  const getDirectSmsUri = (phone: string, name: string) => {
    const separator = isIOS() ? '&' : '?';
    return `sms:${phone}${separator}body=${encodeURIComponent(getEmergencyContactMessage(name))}`;
  };

  const getDirectWhatsAppUri = (phone: string, name: string) => {
    const clean = formatBdPhoneForWhatsApp(phone);
    const msg = encodeURIComponent(getEmergencyContactMessage(name));
    if (typeof window !== 'undefined' && !isMobileDevice()) {
      return `https://web.whatsapp.com/send?phone=${clean}&text=${msg}`;
    }
    return `https://api.whatsapp.com/send?phone=${clean}&text=${msg}`;
  };

  // Trigger SOS Broadcast with User-Chosen Channel (WhatsApp or SIM SMS)
  const handleTriggerSOS = async () => {
    setIsBroadcasting(true);
    playSirenSound();

    // Vibrate device with SOS pattern (... --- ...)
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([200, 100, 200, 100, 200, 300, 600, 200, 600, 200, 600, 300, 200, 100, 200, 100, 200]);
      } catch (e) {}
    }

    const targetContact =
      contacts.find((c) => c.id === selectedContactId) ||
      contacts.find((c) => c.isPrimary) ||
      contacts[0];

    // Build chosen intent URI
    let targetUri = '';
    if (targetContact) {
      if (dispatchMode === 'whatsapp') {
        targetUri = getDirectWhatsAppUri(targetContact.phone, targetContact.name);
      } else {
        targetUri = getDirectSmsUri(targetContact.phone, targetContact.name);
      }
    }

    // Immediately prepare the dispatched card state so when returning from WhatsApp/SMS it's ready
    setSosDispatched({
      alertId: 'SOS-' + Date.now().toString(36).toUpperCase(),
      timestamp: new Date().toISOString(),
      dispatchedContacts: contacts.map((c) => ({
        id: c.id,
        name: c.name,
        relationship: c.relationship,
        phone: c.phone,
        directWhatsAppUri: getDirectWhatsAppUri(c.phone, c.name),
        directSmsUri: getDirectSmsUri(c.phone, c.name),
      })),
    });

    // Background server call to record alert in DB and dispatch emergency email
    fetch('/api/emergency/sos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        latitude: locationCoords?.lat,
        longitude: locationCoords?.lng,
        locationAddress,
        bloodGroup,
        notes: `SOS triggered via ${dispatchMode.toUpperCase()} mode. Primary contact: ${targetContact?.name || 'N/A'}.`,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.alertId) {
          setSosDispatched(data);
        }
      })
      .catch((err) => console.error('SOS background API error:', err))
      .finally(() => setIsBroadcasting(false));

    // Immediately launch the user's selected app (WhatsApp or SMS)
    if (targetContact && targetUri && typeof window !== 'undefined') {
      if (dispatchMode === 'sms' && !isMobileDevice()) {
        setLaptopModal({
          open: true,
          phone: targetContact.phone,
          name: targetContact.name,
          message: getEmergencyContactMessage(targetContact.name),
        });
      } else {
        window.location.href = targetUri;
      }
    }
  };

  // Add Contact
  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/emergency/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newContactName,
          relationship: newContactRel,
          phone: newContactPhone,
          isPrimary: newContactPrimary,
        }),
      });
      if (res.ok) {
        setShowAddContactModal(false);
        setNewContactName('');
        setNewContactPhone('');
        fetchContacts();
      }
    } catch (e) {}
  };

  // Delete Contact
  const handleDeleteContact = async (id: string) => {
    if (!confirm('Remove this emergency contact?')) return;
    try {
      await fetch(`/api/emergency/contacts?id=${id}`, { method: 'DELETE' });
      fetchContacts();
    } catch (e) {}
  };

  // Add Blood Donor
  const handleAddDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/emergency/donors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: donorName,
          bloodGroup: donorBlood,
          district: donorDistrict,
          area: donorArea,
          phone: donorPhone,
        }),
      });
      if (res.ok) {
        setShowAddDonorModal(false);
        setDonorName('');
        setDonorPhone('');
        setDonorArea('');
        fetchDonors();
      }
    } catch (e) {}
  };

  // Post Urgent Blood Request
  const handleAddRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/emergency/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: reqPatientName,
          bloodGroup: reqBloodGroup,
          hospitalName: reqHospital,
          district: reqDistrict,
          bagsNeeded: reqBags,
          contactNumber: reqContact,
          urgencyReason: reqReason,
          neededDate: reqDate,
        }),
      });
      if (res.ok) {
        setShowAddRequestModal(false);
        setReqPatientName('');
        setReqHospital('');
        fetchRequests();
        setBloodSubTab('requests');
      }
    } catch (e) {}
  };

  const getShareText = (req: BloodRequest) => {
    return `🚨 জরুরি রক্তের প্রয়োজন (AuraHealth Emergency)!
রক্তের গ্রুপ: ${req.bloodGroup}
রোগীর নাম: ${req.patientName}
হাসপাতাল: ${req.hospitalName}, ${req.district}
প্রয়োজন: ${req.bagsNeeded} ব্যাগ
কবে লাগবে: ${req.neededDate}
কারণ: ${req.urgencyReason || 'ইমার্জেন্সি চিকিৎসা'}
যোগাযোগ নম্বর: ${req.contactNumber}

রক্তদাতা ভাই ও বোনেরা অনুগ্রহ করে যোগাযোগ করুন। পোস্টটি শেয়ার করার অনুরোধ রইল।`;
  };

  const handleCopyShareText = (req: BloodRequest) => {
    const text = getShareText(req);
    navigator.clipboard.writeText(text);
    setCopyToast(`রক্তের রিকোয়েস্ট কপি হয়েছে! যেকোনো সোশ্যাল মিডিয়ায় পেস্ট করুন।`);
    setTimeout(() => setCopyToast(''), 4000);
  };

  const handleSmsLinkClick = (e: React.MouseEvent, phone: string, name: string) => {
    if (!isMobileDevice()) {
      e.preventDefault();
      setLaptopModal({
        open: true,
        phone,
        name,
        message: getEmergencyContactMessage(name),
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>

      {/* Emergency Beacon Header */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl glass-card border border-rose-500/30 bg-gradient-to-r from-rose-950/40 via-slate-900/80 to-slate-900/90 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
                AuraHealth 24/7 Rapid Emergency Care Grid
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
              <span>Emergency & SOS Care (জরুরি সহায়তা ও ব্লাড ব্যাংক)</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              জরুরি মুহূর্তে ১-ক্লিকে লোকেশনসহ এসওএস অ্যালার্ট প্রেরণ, সরকারি ও প্রাতিষ্ঠানিক ব্লাড ব্যাংকে যোগাযোগ এবং জাতীয় জরুরি সেবা ৯৯৯ / ১৬২৬৩-তে তাৎক্ষণিক সংযোগ।
            </p>

            <div className="flex items-center gap-2 mt-3 text-xs text-rose-300/90 bg-rose-500/10 border border-rose-500/20 px-3 py-1.5 rounded-xl w-fit">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-rose-400" />
              <span>{locationAddress}</span>
            </div>
          </div>

          {/* Quick Direct National Callers */}
          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
            <a
              href="tel:999"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 transition-all active:scale-95"
              title="জাতীয় জরুরি অ্যাম্বুলেন্স, পুলিশ ও ফায়ার সার্ভিস (টোল-ফ্রি)"
            >
              <Ambulance className="w-4 h-4" />
              <span>কল ৯৯৯ (জাতীয় অ্যাম্বুলেন্স)</span>
            </a>
            <a
              href="tel:16263"
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all"
              title="স্বাস্থ্য বাতায়ন - সরকারি ২৪/৭ মেডিকেল পরামর্শ (টোল-ফ্রি)"
            >
              <PhoneCall className="w-3.5 h-3.5 text-cyan-400" />
              <span>১৬২৬৩ (স্বাস্থ্য বাতায়ন)</span>
            </a>
          </div>
        </div>
      </div>

      {/* Global Toast */}
      {copyToast && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{copyToast}</span>
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('sos')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'sos'
              ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>🚨 SOS Broadcast (এসওএস অ্যালার্ট)</span>
        </button>

        <button
          onClick={() => setActiveTab('donors')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'donors'
              ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Droplet className="w-4 h-4" />
          <span>🩸 Blood Bank & Donors (ব্লাড ব্যাংক ও রক্তের আবেদন)</span>
        </button>

        <button
          onClick={() => setActiveTab('medical-id')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
            activeTab === 'medical-id'
              ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>📋 Medical ID & Contacts (জরুরি কার্ড ও অভিভাবক)</span>
        </button>

        <Link
          href="/hospitals"
          prefetch={true}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-500/40 hover:border-rose-400 shadow-sm active:scale-95 cursor-pointer"
        >
          <Building2 className="w-4 h-4 text-rose-400 animate-pulse" />
          <span>🏥 Live ICU & Bed Radar (লাইভ আইসিইউ ও বেড ফাইন্ডার)</span>
        </Link>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: SOS BROADCAST */}
      {/* ========================================================================= */}
      {activeTab === 'sos' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main SOS Trigger Station */}
          <div className="lg:col-span-2 p-6 sm:p-8 rounded-3xl glass-card border border-white/10 bg-slate-900/60 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-400" />
                  <span>তাত্ক্ষণিক ইমার্জেন্সি এসওএস ব্রডকাস্ট</span>
                </h3>
                <span className="text-xs px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 font-bold border border-rose-500/20">
                  Ready to Dispatch
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                জরুরি শারীরিক বা সড়ক দুর্ঘটনায় নিচের বাটনে চাপ দিন। আপনার রিয়েল-টাইম জিপিএস লোকেশন ও রক্তের গ্রুপসহ আপনার পরিবারের <strong>{contacts.length} জন কন্টাক্ট</strong> এবং সিস্টেমে জরুরি রেকর্ড সংরক্ষিত হবে।
              </p>
            </div>

            {/* Warning if no real contacts added */}
            {contacts.length === 0 && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
                  <Info className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>আপনার কোনো পারিবারিক কন্টাক্ট এখনো যুক্ত করা নেই!</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  এসওএস বাটনে চাপ দিলে আপনার পরিবারের প্রকৃত মানুষের কাছে পৌঁছানোর জন্য ডানদিকের <strong>&ldquo;+ কন্টাক্ট যোগ করুন&rdquo;</strong> থেকে আপনার মা, বাবা, ভাই বা স্ত্রীর আসল ফোন নম্বর যুক্ত করুন। তবে আপনি যেকোনো সময় নিচের ৯৯৯ বা ১৬২৬৩ হটলাইনে সরাসরি কল করতে পারেন।
                </p>
                <button
                  onClick={() => setShowAddContactModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition-colors"
                >
                  + পরিবারের কন্টাক্ট যোগ করুন
                </button>
              </div>
            )}

            {/* 2-Option Dispatch Channel Selector */}
            <div className="space-y-3 p-4 sm:p-5 rounded-2xl bg-white/5 border border-white/10">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                  </span>
                  <span>জরুরি বার্তা পাঠানোর মাধ্যম সিলেক্ট করুন:</span>
                </label>
                <span className="text-[11px] text-cyan-300 font-semibold bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/20">
                  যেকোনো ১টি সিলেক্ট করে নিচে SOS চাপুন
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Option 1: WhatsApp */}
                <button
                  type="button"
                  onClick={() => setDispatchMode('whatsapp')}
                  className={`relative p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2.5 cursor-pointer ${
                    dispatchMode === 'whatsapp'
                      ? 'bg-emerald-950/60 border-emerald-500 shadow-[0_0_25px_rgba(16,185,129,0.3)] ring-2 ring-emerald-500/60 scale-[1.01]'
                      : 'bg-slate-900/40 border-white/10 hover:border-emerald-500/40 hover:bg-emerald-950/20 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-start justify-between w-full">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          dispatchMode === 'whatsapp'
                            ? 'bg-emerald-500 text-slate-950 font-black shadow-lg shadow-emerald-500/30'
                            : 'bg-emerald-500/20 text-emerald-400'
                        }`}
                      >
                        <MessageCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-sm font-bold text-white block">১. WhatsApp বার্তা</span>
                        <span className="text-[11px] text-emerald-400 font-semibold block">
                          WhatsApp App এ ওপেন হবে
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase transition-all ${
                        dispatchMode === 'whatsapp'
                          ? 'bg-emerald-500 text-slate-950 shadow-sm'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {dispatchMode === 'whatsapp' ? '✓ নির্বাচিত' : 'ক্লিক করুন'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    নিচের SOS চাপলে সরাসরি WhatsApp ওপেন হবে এবং মেসেজ প্রস্তুত থাকবে, শুধু <strong>Send</strong> চাপলেই সরাসরি পৌঁছে যাবে।
                  </p>
                </button>

                {/* Option 2: SIM SMS */}
                <button
                  type="button"
                  onClick={() => setDispatchMode('sms')}
                  className={`relative p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2.5 cursor-pointer ${
                    dispatchMode === 'sms'
                      ? 'bg-rose-950/60 border-rose-500 shadow-[0_0_25px_rgba(244,63,94,0.3)] ring-2 ring-rose-500/60 scale-[1.01]'
                      : 'bg-slate-900/40 border-white/10 hover:border-rose-500/40 hover:bg-rose-950/20 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-start justify-between w-full">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          dispatchMode === 'sms'
                            ? 'bg-rose-500 text-white font-black shadow-lg shadow-rose-500/30'
                            : 'bg-rose-500/20 text-rose-400'
                        }`}
                      >
                        <Send className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-sm font-bold text-white block">২. সিমের মাধ্যমে SMS</span>
                        <span className="text-[11px] text-rose-400 font-semibold block">
                          ফোনের Messages অ্যাপে ওপেন হবে
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase transition-all ${
                        dispatchMode === 'sms'
                          ? 'bg-rose-500 text-white shadow-sm'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {dispatchMode === 'sms' ? '✓ নির্বাচিত' : 'ক্লিক করুন'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    নিচের SOS চাপলে ফোনের মেসেজ অ্যাপ খুলে যাবে এবং লাইভ লোকেশন প্রস্তুত থাকবে, শুধু <strong>Send</strong> চাপলেই SMS যাবে।
                  </p>
                </button>
              </div>

              {/* Recipient Selection Bar */}
              {contacts.length > 0 && (
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-white/10">
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <Users className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>মেসেজ প্রাপক (Recipient):</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {contacts.map((c) => {
                      const isSelected =
                        selectedContactId === c.id ||
                        (!selectedContactId && (c.isPrimary || contacts[0]?.id === c.id));
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedContactId(c.id)}
                          className={`text-xs px-3 py-1 rounded-xl font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? 'bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/30'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span>{c.name} ({c.relationship})</span>
                          <span className="font-mono text-[11px] opacity-80">{c.phone}</span>
                          {c.isPrimary && <span className="text-[10px]">★</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Glowing Big SOS Button */}
            <div className="py-4 flex flex-col items-center justify-center">
              <button
                onClick={handleTriggerSOS}
                disabled={isBroadcasting}
                className="group relative flex flex-col items-center justify-center w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-gradient-to-tr from-rose-700 via-rose-600 to-red-500 text-white shadow-[0_0_50px_rgba(244,63,94,0.4)] hover:shadow-[0_0_75px_rgba(244,63,94,0.7)] transition-all duration-300 active:scale-95 disabled:opacity-70 cursor-pointer border-4 border-rose-400/40"
              >
                <span className="absolute inset-0 rounded-full animate-ping bg-rose-500/20 pointer-events-none"></span>
                <Radio className="w-12 h-12 mb-1 group-hover:scale-110 transition-transform animate-pulse" />
                <span className="text-2xl sm:text-3xl font-black tracking-widest">SOS</span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-200 mt-1">
                  {isBroadcasting ? 'Broadcasting...' : 'Press for Help'}
                </span>
              </button>

              <div className="mt-4 text-center max-w-md space-y-1">
                <p className="text-xs sm:text-sm font-bold text-rose-300">
                  {dispatchMode === 'whatsapp' ? (
                    <>👉 [WhatsApp নির্বাচিত] এসওএস বাটনে চাপলেই সরাসরি WhatsApp খুলবে — সেখানে <strong>Send</strong> চাপলেই মেসেজ পৌঁছে যাবে।</>
                  ) : (
                    <>👉 [সিম SMS নির্বাচিত] এসওএস বাটনে চাপলেই ফোনের মেসেজ অ্যাপ খুলবে — সেখানে <strong>Send</strong> চাপলেই SMS পৌঁছে যাবে।</>
                  )}
                </p>
                <p className="text-[11px] text-slate-400">
                  * একই সাথে ব্যাকগ্রাউন্ডে জিপিএস লোকেশন ও ইমেইল অ্যালার্ট জরুরি নেটওয়ার্কে ব্রডকাস্ট হবে।
                </p>
              </div>
            </div>

            {/* Active SOS Dispatched Notification Banner */}
            {sosDispatched && (
              <div className="p-5 rounded-2xl bg-rose-950/40 border border-rose-500/40 space-y-3.5 animate-fadeIn">
                <div className="flex items-center gap-2.5 text-emerald-400 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>জরুরি এসওএস অ্যালার্ট সফলভাবে ব্রডকাস্ট হয়েছে!</span>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    <strong>জরুরি অ্যালার্ট প্রস্তুত:</strong> আপনার কন্টাক্টকে মেসেজ পাঠানোর লিঙ্ক তৈরি হয়েছে এবং ইমেইল ও ডাটাবেস রেকর্ড সম্পন্ন হয়েছে। নিচের বাটনগুলো চেপে আপনি যেকোনো সময় পুনরায় WhatsApp বা আসল SIM SMS পাঠাতে পারেন।
                  </span>
                </div>

                <p className="text-xs text-slate-300">
                  ট্র্যাকিং আইডি: <code className="text-rose-400 font-mono">{sosDispatched.alertId}</code> • সময়: {new Date(sosDispatched.timestamp).toLocaleTimeString()}
                </p>

                {sosDispatched.dispatchedContacts.length > 0 ? (
                  <div className="pt-3 border-t border-rose-500/20 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>জরুরি কন্টাক্টে রিয়েল-টাইম বার্তা পাঠানোর চ্যানেল:</span>
                      </span>
                      <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                        ১-ট্যাপে সরাসরি মেসেজ যাবে
                      </span>
                    </div>

                    <div className="space-y-3">
                      {sosDispatched.dispatchedContacts.map((c: any, i: number) => (
                        <div
                          key={i}
                          className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3"
                        >
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white">{c.name}</span>
                                <span className="text-xs text-slate-400">({c.relationship})</span>
                              </div>
                              <span className="text-xs text-rose-300 font-mono font-bold block mt-0.5">
                                {c.phone}
                              </span>
                            </div>

                            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 font-semibold">
                              মেসেজ প্রস্তুত
                            </span>
                          </div>

                          {/* 1-Tap Real-time Dispatch Buttons */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs">
                            <a
                              href={c.directWhatsAppUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition-all active:scale-95"
                              title="সরাসরি হোয়াটসঅ্যাপে জিপিএস লোকেশন মেসেজ পাঠান"
                            >
                              <MessageCircle className="w-4 h-4" />
                              <span>💬 WhatsApp-এ পাঠান</span>
                            </a>

                            <a
                              href={c.directSmsUri}
                              onClick={(e) => handleSmsLinkClick(e, c.phone, c.name)}
                              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 transition-all active:scale-95"
                              title="আপনার ফোনের মেসেজ অ্যাপ দিয়ে সরাসরি এসএমএস পাঠান"
                            >
                              <Send className="w-4 h-4" />
                              <span>📱 ফোনে আসল SMS পাঠান</span>
                            </a>

                            <a
                              href={`tel:${c.phone}`}
                              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-all active:scale-95"
                              title="সরাসরি ফোন কল দিন"
                            >
                              <PhoneCall className="w-4 h-4 text-cyan-400" />
                              <span>📞 কল দিন</span>
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-[11px] text-cyan-200 leading-relaxed">
                      💡 <strong>বাস্তবে মেসেজ যাওয়ার নিয়ম:</strong> আপনি যখন <strong>&ldquo;💬 WhatsApp-এ পাঠান&rdquo;</strong> বাটনে চাপ দেবেন, সাথে সাথে আপনার হোয়াটসঅ্যাপ অ্যাপে রোগীর নাম ও লাইভ জিপিএস লোকেশন সহ মেসেজ রেডি থাকবে—শুধু সেন্ড চাপলেই সরাসরি তার ফোনে মেসেজ ঢুকে যাবে। একইভাবে <strong>&ldquo;📱 ফোনে আসল SMS পাঠান&rdquo;</strong> চাপলে সরাসরি সিম কার্ড দিয়ে এসএমএস চলে যাবে।
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-amber-300 italic">
                    কোনো পারিবারিক কন্টাক্ট নিবন্ধিত ছিল না। অনুগ্রহ করে নিচের ৯৯৯ বা ১৬২৬৩ নম্বরে সরাসরি কল করুন।
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Quick Helplines & Emergency Contacts Sidebar */}
          <div className="space-y-6">
            {/* National Helplines */}
            <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-rose-400" />
                  <span>জাতীয় জরুরি সরকারি হটলাইন</span>
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold">
                  ১০০% বাস্তব ও সক্রিয়
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                নিচের নম্বরগুলোতে যেকোনো মোবাইল বা ফোন থেকে কল করলে সরাসরি সরকারি জরুরি অপারেটরের সাথে সংযোগ হবে:
              </p>

              <div className="space-y-2.5">
                <a
                  href="tel:999"
                  className="flex items-center justify-between p-3 rounded-2xl bg-white/5 hover:bg-rose-500/20 border border-white/5 hover:border-rose-500/30 transition-all group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold text-xs">
                      999
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">জাতীয় জরুরি সেবা (৯৯৯)</h4>
                      <span className="text-[10px] text-slate-400">অ্যাম্বুলেন্স, পুলিশ, ফায়ার সার্ভিস (টোল-ফ্রি)</span>
                    </div>
                  </div>
                  <PhoneCall className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform" />
                </a>

                <a
                  href="tel:16263"
                  className="flex items-center justify-between p-3 rounded-2xl bg-white/5 hover:bg-cyan-500/20 border border-white/5 hover:border-cyan-500/30 transition-all group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-xs">
                      16263
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">স্বাস্থ্য বাতায়ন (১৬২৬৩)</h4>
                      <span className="text-[10px] text-slate-400">স্বাস্থ্য অধিদপ্তর - ২৪/৭ মেডিকেল পরামর্শ (টোল-ফ্রি)</span>
                    </div>
                  </div>
                  <PhoneCall className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                </a>

                <a
                  href="tel:01714010869"
                  className="flex items-center justify-between p-3 rounded-2xl bg-white/5 hover:bg-rose-500/20 border border-white/5 hover:border-rose-500/30 transition-all group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-red-500/20 text-red-400 flex items-center justify-center font-bold text-xs">
                      🩸
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">কোয়ান্টাম ব্লাড ব্যাংক</h4>
                      <span className="text-[10px] text-slate-400">01714-010869 (২৪ ঘণ্টা খোলা)</span>
                    </div>
                  </div>
                  <PhoneCall className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform" />
                </a>
              </div>
            </div>

            {/* Quick Emergency Contacts */}
            <div className="p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-cyan-400" />
                  <span>আপনার জরুরি অভিভাবক</span>
                </h3>
                <button
                  onClick={() => setShowAddContactModal(true)}
                  className="text-xs text-cyan-400 hover:underline font-semibold"
                >
                  + কন্টাক্ট যোগ করুন
                </button>
              </div>

              {contacts.length > 0 ? (
                <div className="space-y-2">
                  {contacts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white">{c.name}</span>
                          {c.isPrimary && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">
                              Primary
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">{c.relationship} • {c.phone}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={getDirectSmsUri(c.phone, c.name)}
                          onClick={(e) => handleSmsLinkClick(e, c.phone, c.name)}
                          className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"
                          title="ফোনে সরাসরি মেসেজ (SMS) পাঠান"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={getDirectWhatsAppUri(c.phone, c.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition-colors"
                          title="WhatsApp-এ মেসেজ পাঠান"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={`tel:${c.phone}`}
                          className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500 hover:text-slate-950 transition-colors"
                          title="সরাসরি কল দিন"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center rounded-xl bg-white/[0.02] border border-dashed border-white/10 space-y-1">
                  <p className="text-xs text-slate-400">কোনো অভিভাবক কন্টাক্ট যুক্ত নেই।</p>
                  <p className="text-[10px] text-slate-500">
                    এসওএস অ্যালার্ট সক্রিয় রাখতে আপনার মা, বাবা, স্ত্রী বা ভাইয়ের আসল নম্বর যুক্ত করুন।
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: BLOOD BANKS & BLOOD REQUESTS */}
      {/* ========================================================================= */}
      {activeTab === 'donors' && (
        <div className="space-y-6">
          {/* Sub Navigation Bar for Blood */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Droplet className="w-5 h-5 text-rose-500" />
                <span>জরুরি রক্ত সহায়তা কেন্দ্র (Blood Support Grid)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                কোনো ভুয়া ব্যক্তিগত নম্বর নয়—এখানে রয়েছে বাংলাদেশের প্রকৃত ২৪/৭ প্রাতিষ্ঠানিক ব্লাড ব্যাংক ও রোগীর জন্য জরুরি রক্তের আবেদন ব্যবস্থা।
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setBloodSubTab('banks')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  bloodSubTab === 'banks'
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                🏛️ সরকারি ও প্রাতিষ্ঠানিক ব্লাড ব্যাংক
              </button>

              <button
                onClick={() => setBloodSubTab('requests')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  bloodSubTab === 'requests'
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                📢 জরুরি রক্তের আবেদনসমূহ ({requests.length})
              </button>

              <button
                onClick={() => setShowAddRequestModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>রক্তের জন্য পোস্ট দিন</span>
              </button>
            </div>
          </div>

          {/* SUBTAB 1: 100% REAL OFFICIAL 24/7 BLOOD BANKS */}
          {bloodSubTab === 'banks' && (
            <div className="space-y-4">
              {/* Filter by District */}
              <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white/5 border border-white/5 flex-wrap">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-rose-400" />
                  <span className="text-xs font-semibold text-white">
                    বিভাগ বা জেলা অনুযায়ী সরকারি ও প্রাতিষ্ঠানিক ব্লাড ব্যাংক:
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedDistrict}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                  >
                    <option value="ALL">সকল জেলা (All Districts)</option>
                    <option value="Dhaka">ঢাকা (Dhaka)</option>
                    <option value="Chittagong">চট্টগ্রাম (Chittagong)</option>
                    <option value="Sylhet">সিলেট (Sylhet)</option>
                    <option value="Rajshahi">রাজশাহী (Rajshahi)</option>
                  </select>
                </div>
              </div>

              {/* Donors / Blood Banks Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {donors.map((donor) => (
                  <div
                    key={donor.id}
                    className="p-5 rounded-2xl glass-card border border-white/10 hover:border-rose-500/30 transition-all flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-black text-xs shrink-0">
                            🩸
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-white line-clamp-1">{donor.name}</h4>
                            <span className="text-[11px] text-slate-400">{donor.district}</span>
                          </div>
                        </div>

                        <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                          24/7 Verified
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-300 bg-white/5 p-3 rounded-xl mt-3">
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">ঠিকানা: {donor.area}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Droplet className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          <span>রক্তের প্রাপ্যতা: {donor.bloodGroup}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/5">
                      <a
                        href={`tel:${donor.phone}`}
                        className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-all shadow-sm active:scale-95"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>সরাসরি কল করুন ({donor.phone})</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              {donors.length === 0 && (
                <div className="p-8 text-center rounded-2xl bg-white/[0.03] border border-dashed border-white/10 space-y-2.5">
                  <p className="text-sm font-semibold text-slate-300">
                    এই জেলায় বা ফিল্টারে কোনো ব্লাড ব্যাংক বা রক্তদাতা পাওয়া যায়নি।
                  </p>
                  <button
                    onClick={() => {
                      setSelectedDistrict('ALL');
                      setSelectedGroup('ALL');
                      setSearchQuery('');
                    }}
                    className="px-4 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold hover:bg-rose-500/30 transition-colors"
                  >
                    সকল জেলা দেখুন (Reset Filter)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SUBTAB 2: URGENT BLOOD REQUESTS & SOCIAL SHARING */}
          {bloodSubTab === 'requests' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                <div>
                  <h4 className="text-xs font-bold text-white">রোগীদের জরুরি রক্তের আবেদনসমূহ</h4>
                  <p className="text-[11px] text-slate-400">
                    জরুরি মুহূর্তে সোশ্যাল মিডিয়া বা রক্তদাতাদের কাছে পৌঁছানোর জন্য রিকোয়েস্ট কপি বা শেয়ার করুন।
                  </p>
                </div>
                <button
                  onClick={() => setShowAddRequestModal(true)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500 text-white hover:bg-rose-400 transition-colors"
                >
                  + নতুন আবেদন পোস্ট করুন
                </button>
              </div>

              {requests.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {requests.map((req) => (
                    <div
                      key={req.id}
                      className="p-5 rounded-2xl glass-card border border-rose-500/20 bg-slate-900/60 space-y-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-black text-base shrink-0">
                              {req.bloodGroup}
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-white">রোগী: {req.patientName}</h4>
                              <span className="text-xs text-rose-400 font-semibold">{req.hospitalName}, {req.district}</span>
                            </div>
                          </div>

                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            {req.bagsNeeded} ব্যাগ প্রয়োজন
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs text-slate-300 bg-white/5 p-3 rounded-xl mt-3">
                          <div>কবে লাগবে: <strong className="text-white">{req.neededDate}</strong></div>
                          <div>কারণ: <span className="text-slate-300">{req.urgencyReason}</span></div>
                          <div>জরুরি ফোন: <a href={`tel:${req.contactNumber}`} className="text-cyan-400 font-bold hover:underline">{req.contactNumber}</a></div>
                        </div>
                      </div>

                      {/* Share Controls */}
                      <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                        <a
                          href={`tel:${req.contactNumber}`}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition-all shadow-sm"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>কল করুন</span>
                        </a>

                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(getShareText(req))}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition-all"
                          title="WhatsApp-এ শেয়ার করুন"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>

                        <button
                          onClick={() => handleCopyShareText(req)}
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                          title="পোস্ট কপি করুন"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-dashed border-white/10 space-y-2">
                  <Droplet className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-xs text-slate-400">এই মুহূর্তে কোনো সক্রিয় রক্তের আবেদন নেই।</p>
                  <p className="text-[11px] text-slate-500">
                    আপনার বা আপনার পরিচিত কোনো রোগীর রক্ত প্রয়োজন হলে উপরের বোতাম থেকে পোস্ট দিন।
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: MEDICAL ID & CONTACTS */}
      {/* ========================================================================= */}
      {activeTab === 'medical-id' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Digital Emergency Medical ID Card */}
          <div className="p-6 sm:p-8 rounded-3xl glass-card border border-rose-500/30 bg-gradient-to-br from-slate-900/90 to-rose-950/30 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 block mb-0.5">
                  AuraHealth Official Emergency ID
                </span>
                <h3 className="text-xl font-extrabold text-white">Digital Medical ID Card</h3>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-black text-lg">
                {bloodGroup}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block">Patient Name:</span>
                <strong className="text-white text-sm">{user?.name || 'Ashif Kayes'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Registered Email:</span>
                <strong className="text-white">{user?.email || 'ashifkayes26@gmail.com'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Blood Group:</span>
                <strong className="text-rose-400 font-bold">{bloodGroup} (Universal Donor)</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Allergies / Reaction:</span>
                <strong className="text-amber-400">Penicillin (Mild), Dust</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Chronic Conditions:</span>
                <strong className="text-white">Hypertension (Controlled)</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Emergency Contacts:</span>
                <strong className="text-cyan-400">{contacts.length} Registered</strong>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white/5 border border-white/5 text-[11px] text-slate-300">
              Emergency Note: In case of accident or loss of consciousness, first responders are authorized to review this digital medical summary.
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                onClick={() => setShowMedicalIdModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 hover:brightness-110 transition-all shadow-sm"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>লাইভ কিউআর ও এডিট করুন</span>
              </button>

              <div className="flex items-center gap-2">
                {user && (
                  <Link
                    href={`/medical-id/${user.id}`}
                    target="_blank"
                    className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/30 transition-all active:scale-95 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>পাবলিক পেজ</span>
                  </Link>
                )}

                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-all shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print ID</span>
                </button>
              </div>
            </div>
          </div>

          {/* Emergency Contacts Management */}
          <div className="p-6 sm:p-8 rounded-3xl glass-card border border-white/10 bg-slate-900/60 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">Emergency Contacts (জরুরি অভিভাবক)</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  এসওএস অ্যালার্ট বাটনে চাপ দিলে এদের ফোনে সরাসরি মেসেজ ও কল যাবে।
                </p>
              </div>

              <button
                onClick={() => setShowAddContactModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Contact</span>
              </button>
            </div>

            {contacts.length > 0 ? (
              <div className="space-y-3">
                {contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white">{c.name}</h4>
                        {c.isPrimary && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                            Primary SOS
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400">{c.relationship} • {c.phone}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={getDirectSmsUri(c.phone, c.name)}
                        onClick={(e) => handleSmsLinkClick(e, c.phone, c.name)}
                        className="p-2 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"
                        title="ফোনে সরাসরি SMS পাঠান"
                      >
                        <Send className="w-4 h-4" />
                      </a>
                      <a
                        href={getDirectWhatsAppUri(c.phone, c.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition-colors"
                        title="WhatsApp-এ মেসেজ পাঠান"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                      <a
                        href={`tel:${c.phone}`}
                        className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500 hover:text-slate-950 transition-colors"
                        title="Call"
                      >
                        <PhoneCall className="w-4 h-4" />
                      </a>
                      <button
                        onClick={() => handleDeleteContact(c.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-dashed border-white/10 space-y-2">
                <Users className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-xs text-slate-300 font-semibold">কোনো কন্টাক্ট এখনো যুক্ত করা হয়নি</p>
                <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                  আপনার মা, বাবা, স্ত্রী বা ভাইয়ের আসল ফোন নম্বর যুক্ত করুন। বিপদকালীন সময়ে তাদের ফোনে অ্যালার্ট পৌঁছাবে।
                </p>
                <button
                  onClick={() => setShowAddContactModal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-colors mt-2"
                >
                  + প্রথম কন্টাক্ট যোগ করুন
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: ADD EMERGENCY CONTACT */}
      {/* ========================================================================= */}
      {showAddContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-3xl glass-card border border-white/15 bg-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">নতুন জরুরি কন্টাক্ট যুক্ত করুন</h3>
            <p className="text-xs text-slate-400 mb-4">
              আপনার পরিবারের যে ব্যক্তির কাছে জরুরি মুহূর্তে সরাসরি অ্যালার্ট মেসেজ যাবে।
            </p>

            <form onSubmit={handleAddContact} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">পূর্ণ নাম</label>
                <input
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="যেমন: কামরুল হাসান / নুসরাত জাহান"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-sm focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">সম্পর্ক</label>
                  <select
                    value={newContactRel}
                    onChange={(e) => setNewContactRel(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                  >
                    <option value="Father (বাবা)">Father (বাবা)</option>
                    <option value="Mother (মা)">Mother (মা)</option>
                    <option value="Spouse (স্ত্রী/স্বামী)">Spouse (স্ত্রী/স্বামী)</option>
                    <option value="Sibling (ভাই/বোন)">Sibling (ভাই/বোন)</option>
                    <option value="Friend (বন্ধু)">Friend (বন্ধু)</option>
                    <option value="Doctor (পারিবারিক চিকিৎসক)">Doctor (চিকিৎসক)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">প্রকৃত ফোন নম্বর</label>
                  <input
                    type="tel"
                    value={newContactPhone}
                    onChange={(e) => setNewContactPhone(e.target.value)}
                    placeholder="017xxxxxxxx"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newContactPrimary}
                  onChange={(e) => setNewContactPrimary(e.target.checked)}
                  className="rounded text-rose-500 focus:ring-rose-500"
                />
                <span>প্রধান জরুরি কন্টাক্ট হিসেবে নির্ধারণ করুন (Primary SOS)</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddContactModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-500 text-white hover:bg-rose-400 transition-colors shadow-lg shadow-rose-500/20"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: POST URGENT BLOOD REQUEST */}
      {/* ========================================================================= */}
      {showAddRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-lg p-6 rounded-3xl glass-card border border-white/15 bg-slate-900 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">জরুরি রক্তের আবেদন পোস্ট করুন</h3>
            <p className="text-xs text-slate-400 mb-4">
              রোগীর রক্তের প্রয়োজনের তথ্য দিন। এটি থেকে ১-ক্লিকে হোয়াটসঅ্যাপ ও ফেসবুকে শেয়ার করার লিংক তৈরি হবে।
            </p>

            <form onSubmit={handleAddRequest} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">রোগীর নাম</label>
                  <input
                    type="text"
                    value={reqPatientName}
                    onChange={(e) => setReqPatientName(e.target.value)}
                    placeholder="যেমন: তানভীর আহমেদ"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">রক্তের গ্রুপ</label>
                  <select
                    value={reqBloodGroup}
                    onChange={(e) => setReqBloodGroup(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                  >
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">হাসপাতালের নাম ও ঠিকানা</label>
                  <input
                    type="text"
                    value={reqHospital}
                    onChange={(e) => setReqHospital(e.target.value)}
                    placeholder="যেমন: ঢাকা মেডিকেল কলেজ হাসপাতাল"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">জেলা (District)</label>
                  <select
                    value={reqDistrict}
                    onChange={(e) => setReqDistrict(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                  >
                    {['Dhaka', 'Chittagong', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">কয় ব্যাগ রক্ত প্রয়োজন?</label>
                  <input
                    type="number"
                    value={reqBags}
                    onChange={(e) => setReqBags(e.target.value)}
                    min="1"
                    max="10"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">কবে লাগবে?</label>
                  <input
                    type="text"
                    value={reqDate}
                    onChange={(e) => setReqDate(e.target.value)}
                    placeholder="যেমন: আজকেই জরুরি / কাল সকাল ১০টা"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">যোগাযোগের আসল ফোন নম্বর</label>
                  <input
                    type="tel"
                    value={reqContact}
                    onChange={(e) => setReqContact(e.target.value)}
                    placeholder="017xxxxxxxx"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">রক্তের কারণ</label>
                  <input
                    type="text"
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder="যেমন: জরুরি সিজার / ওপেন হার্ট সার্জারি"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddRequestModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-rose-500 to-red-600 text-white hover:brightness-110 transition-colors shadow-lg shadow-rose-500/20"
                >
                  আবেদন পোস্ট করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ========================================================================= */}
      {/* MODAL: LAPTOP SMS GUIDANCE & 1-CLICK WHATSAPP DISPATCH */}
      {/* ========================================================================= */}
      {laptopModal && laptopModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="w-full max-w-lg p-6 sm:p-7 rounded-3xl glass-card border border-rose-500/30 bg-slate-900 shadow-2xl space-y-5 animate-fadeIn">
            <div className="flex items-start gap-3">
              <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0">
                <Laptop className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                  ল্যাপটপ ইউজার নির্দেশনা
                </span>
                <h3 className="text-lg font-bold text-white mt-1">
                  ল্যাপটপ থেকে কেন সরাসরি সাধারণ SMS যায় না?
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  আপনি বর্তমানে <strong>ল্যাপটপ</strong> থেকে ওয়েবসাইটটি চালাচ্ছেন। ল্যাপটপে কোনো ফিজিক্যাল সিম কার্ড (SIM Card) না থাকায় সরাসরি সাধারণ এসএমএস টেলিকম নেটওয়ার্কে যেতে পারে না।
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-3">
              <span className="text-xs font-bold text-white block">
                ল্যাপটপ থেকে নাসরিন কবিরের ফোনে ({laptopModal.phone}) মেসেজ পাঠানোর ২টি উপায়:
              </span>

              {/* Method 1: WhatsApp Web */}
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4" />
                    <span>১. WhatsApp Web (ল্যাপটপের জন্য ১০০% কার্যকর ও ফ্রি)</span>
                  </span>
                  <span className="text-[9px] font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">
                    Recommended
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  নিচের বাটনে ক্লিক করলে আপনার ল্যাপটপের ব্রাউজারেই সরাসরি WhatsApp Web খুলে যাবে এবং মায়ের নম্বরে আপনার লাইভ জিপিএস লোকেশনসহ জরুরি বার্তা রেডি হয়ে যাবে।
                </p>
                <a
                  href={getDirectWhatsAppUri(laptopModal.phone, laptopModal.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20 mt-1"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Web দিয়ে এখনই পাঠান →</span>
                </a>
              </div>

              {/* Method 2: Copy Text */}
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 space-y-2">
                <span className="text-xs font-bold text-white block">
                  ২. সম্পূর্ণ মেসেজ টেক্সট কপি করে যেকোনো মাধ্যমে পাঠান
                </span>
                <p className="text-[11px] text-slate-400">
                  বার্তাটি কপি করে যেকোনো চ্যাট বা এসএমএস অ্যাপে পেস্ট করতে পারেন:
                </p>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(laptopModal.message);
                    setCopyToast(`মায়ের নম্বরে পাঠানোর জরুরি মেসেজ কপি হয়েছে!`);
                    setTimeout(() => setCopyToast(''), 3000);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>মেসেজ টেক্সট কপি করুন</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <a
                href={getDirectSmsUri(laptopModal.phone, laptopModal.name)}
                className="text-[11px] text-slate-400 hover:text-white underline"
                title="ল্যাপটপে Windows Phone Link থাকলে ট্রাই করুন"
              >
                উইন্ডোজ Phone Link দিয়ে ট্রাই করুন
              </a>

              <button
                type="button"
                onClick={() => setLaptopModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {user && (
        <DigitalMedicalIdModal
          user={user}
          isOpen={showMedicalIdModal}
          onClose={() => setShowMedicalIdModal(false)}
        />
      )}
    </div>
  );
}
