'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Filter,
  CheckCircle2,
  Star,
  Calendar,
  Clock,
  Building,
  ShieldCheck,
  AlertCircle,
  X,
} from 'lucide-react';
import { DoctorProfileData, FamilyMemberData } from '@/lib/types';
import { formatCurrencyBDT } from '@/lib/utils';
import BackButton from '@/components/BackButton';
import { currentClinicDate, parseDoctorSchedule, weekDayForDate } from '@/lib/doctor-schedule';
import { FAMILY_PROFILE_CHANGE_EVENT, getActiveFamilyProfile } from '@/lib/family-profile';

function DoctorsContent() {
  const searchParams = useSearchParams();
  const initialDepartment = searchParams.get('department') || 'ALL';

  const [doctors, setDoctors] = useState<DoctorProfileData[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMemberData[]>([]);
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState<string>('');
  // Filters (FR-07)
  const [department, setDepartment] = useState(initialDepartment);
  const [searchQuery, setSearchQuery] = useState('');
  const [maxFee, setMaxFee] = useState<string>('2000');
  const [minRating, setMinRating] = useState<string>('0');

  // Booking Modal State (FR-08, NFR-03)
  const [bookingDoc, setBookingDoc] = useState<DoctorProfileData | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => currentClinicDate());
  const [selectedSlot, setSelectedSlot] = useState('');
  const [availableBookingSlots, setAvailableBookingSlots] = useState<string[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [problemDescription, setProblemDescription] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  const fetchDoctors = async () => {
    try {
      const params = new URLSearchParams();
      if (department !== 'ALL') params.append('department', department);
      if (searchQuery) params.append('query', searchQuery);
      if (maxFee) params.append('maxFee', maxFee);
      if (minRating && minRating !== '0') params.append('minRating', minRating);

      const res = await fetch(`/api/doctors?${params.toString()}`);
      const data = await res.json();
      if (data.doctors) {
        setDoctors(data.doctors);
        if (department === 'ALL' && !searchQuery) {
          sessionStorage.setItem('aura_cached_doctors', JSON.stringify(data.doctors));
        }
      }
    } catch (err) {
      console.error('Fetch doctors error:', err);
    }
  };

  useEffect(() => {
    if (department === 'ALL' && !searchQuery && maxFee === '2000' && minRating === '0') {
      const cached = sessionStorage.getItem('aura_cached_doctors');
      if (cached) {
        try {
          setDoctors(JSON.parse(cached));
        } catch (e) {}
      }
    }
    fetchDoctors();
  }, [department, maxFee, minRating]);

  useEffect(() => {
    const syncActive = () => {
      const active = getActiveFamilyProfile();
      setSelectedFamilyMemberId(active?.id || '');
    };
    syncActive();

    const cachedFam = sessionStorage.getItem('aura_cached_family');
    if (cachedFam) {
      try {
        setFamilyMembers(JSON.parse(cachedFam));
      } catch {}
    }

    fetch('/api/family')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.members) {
          setFamilyMembers(data.members);
          sessionStorage.setItem('aura_cached_family', JSON.stringify(data.members));
        }
      })
      .catch(() => {});

    window.addEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncActive);
    return () => window.removeEventListener(FAMILY_PROFILE_CHANGE_EVENT, syncActive);
  }, []);

  useEffect(() => {
    if (!bookingDoc) {
      setAvailableBookingSlots([]);
      return;
    }
    let cancelled = false;
    setAvailabilityLoading(true);
    fetch(`/api/appointments/availability?doctorId=${encodeURIComponent(bookingDoc.id)}&date=${encodeURIComponent(selectedDate)}`, { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load available times.');
        return { slots: data.availableSlots as string[], fee: data.consultationFee as number };
      })
      .then(({ slots, fee }) => {
        if (cancelled) return;
        setAvailableBookingSlots(slots);
        setSelectedSlot((current) => slots.includes(current) ? current : slots[0] || '');
        setBookingDoc((current) => current?.id === bookingDoc.id ? { ...current, consultationFee: fee } : current);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setAvailableBookingSlots([]);
          setBookingError(error instanceof Error ? error.message : 'Could not load available times.');
        }
      })
      .finally(() => { if (!cancelled) setAvailabilityLoading(false); });
    return () => { cancelled = true; };
  }, [bookingDoc?.id, selectedDate]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchDoctors();
  };

  const openBookingModal = (doc: DoctorProfileData) => {
    setBookingDoc(doc);
    setSelectedFamilyMemberId(getActiveFamilyProfile()?.id || '');
    setAvailableBookingSlots([]);
    setAvailabilityLoading(true);
    const day = weekDayForDate(selectedDate);
    setSelectedSlot(day ? parseDoctorSchedule(doc.timeSlots, doc.availableDays)[day][0] || '' : '');
    setBookingError('');
    setBookingSuccess('');
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoc) return;
    setBookingError('');
    setBookingSuccess('');
    setBookingLoading(true);

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorId: bookingDoc.id,
          appointmentDate: selectedDate,
          timeSlot: selectedSlot,
          problemDescription,
          consultationType: 'VIDEO',
          familyMemberId: selectedFamilyMemberId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || 'Failed to book appointment slot.');
        return;
      }

      setBookingSuccess('Appointment confirmed! Meeting room generated.');
      setTimeout(() => {
        setBookingDoc(null);
        setBookingSuccess('');
      }, 1500);
    } catch (err: unknown) {
      setBookingError(err instanceof Error ? err.message : 'Error booking appointment');
    } finally {
      setBookingLoading(false);
    }
  };

  const departmentsList = [
    'ALL',
    'Cardiology',
    'Neurology',
    'Gynecology',
    'Dermatology',
    'Pediatrics',
    'Orthopedics',
    'Endocrinology',
    'Gastroenterology',
    'ENT',
    'Psychiatry',
    'Ophthalmology',
    'Pulmonology',
  ];

  const selectedBookingDay = weekDayForDate(selectedDate);
  const bookingSlots = bookingDoc && selectedBookingDay ? availableBookingSlots : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">
              Smart Telemedicine Engine
            </span>
            <span className="px-2 py-0.5 text-[10px] rounded-full bg-cyan-500/20 text-cyan-400 font-bold border border-cyan-500/30">
              Verified Doctors
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Find Verified BMDC Medical Specialists
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            ফিল্টার করে বিশেষজ্ঞ ডাক্তার নির্বাচন করুন এবং রিয়েল-টাইমে ডাবল-বুকিং মুক্ত স্লট কনফার্ম করুন।
          </p>
        </div>
      </div>

      {/* Multi-Filter Search Bar (FR-07) */}
      <div className="p-5 rounded-2xl glass-card border border-white/10 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by doctor name, hospital, or symptoms..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-850 bg-slate-900 border border-white/10 text-white text-sm focus:outline-none focus:border-cyan-500"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl font-bold text-xs bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors shadow-md shadow-cyan-500/20"
          >
            Search
          </button>
        </form>

        {/* Filter Badges & Controls */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/5 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-semibold text-slate-400">Department:</span>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              {departmentsList.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-400">Max Fee:</span>
            <select
              value={maxFee}
              onChange={(e) => setMaxFee(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="800">Under ৳800</option>
              <option value="1000">Under ৳1,000</option>
              <option value="1500">Under ৳1,500</option>
              <option value="2000">All Fees</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-400">Min Rating:</span>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="0">All Ratings</option>
              <option value="4.5">★ 4.5 & Above</option>
              <option value="4.8">★ 4.8 & Above</option>
            </select>
          </div>
        </div>
      </div>

      {/* Doctor Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {doctors.length > 0 ? (
          doctors.map((doc) => (
            <div
              key={doc.id}
              className="p-5 rounded-2xl glass-card glass-card-hover border border-white/10 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={doc.user?.avatar || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200'}
                      alt={doc.user?.name || 'Doctor'}
                      onError={(e) => {
                        const fallback = 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=200';
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                      className="w-14 h-14 rounded-2xl object-cover border border-emerald-500/30 bg-slate-900 shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-bold text-white">
                          {doc.user?.name}
                        </h3>
                        {/* FR-15: Verified Badge */}
                        <div title="BMDC Verified Medical Practitioner">
                          <ShieldCheck className="w-4 h-4 text-cyan-400" />
                        </div>
                      </div>
                      <span className="text-xs text-emerald-400 font-semibold block">
                        {doc.specialization}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {doc.bmdcRegNum}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{doc.rating}</span>
                    </div>
                    {doc.isOnLeave && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 text-[10px] font-bold border border-rose-500/30">
                        On Leave
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-xs text-slate-300 space-y-1 mb-4">
                  <div className="text-slate-400 font-medium">{doc.degrees}</div>
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{doc.hospital}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Experience: {doc.experienceYears}+ Years</span>
                  </div>
                </div>

                {doc.bio && (
                  <p className="text-[11px] text-slate-400 line-clamp-2 italic mb-4">
                    &ldquo;{doc.bio}&rdquo;
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">Consultation Fee</span>
                  <span className="text-sm font-black text-white">
                    {formatCurrencyBDT(doc.consultationFee)}
                  </span>
                </div>

                {doc.isOnLeave ? (
                  <span className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white/5 text-slate-400 border border-white/10">
                    Booking Paused
                  </span>
                ) : (
                  <button
                    onClick={() => openBookingModal(doc)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20 active:scale-95 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Book Slot</span>
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full py-12 text-center text-xs text-slate-400">
            No doctors matched your filter criteria. Try adjusting the department or fee filters.
          </div>
        )}
      </div>

      {/* Booking Slot Modal (FR-08, NFR-03) */}
      {bookingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-3xl glass-card border border-white/20 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
              <div>
                <h3 className="text-base font-bold text-white">Book Appointment Slot</h3>
                <p className="text-xs text-slate-400">
                  {bookingDoc.user?.name} ({bookingDoc.specialization})
                </p>
              </div>
              <button
                onClick={() => setBookingDoc(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingError && (
              <div className="p-3 mb-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            {bookingSuccess && (
              <div className="p-3 mb-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{bookingSuccess}</span>
              </div>
            )}

            <form onSubmit={handleBookAppointment} className="space-y-4">
              {familyMembers.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-cyan-300 block mb-1">
                    Booking For (রোগী নির্বাচন করুন)
                  </label>
                  <select
                    value={selectedFamilyMemberId}
                    onChange={(e) => setSelectedFamilyMemberId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-cyan-500/30 text-white text-xs focus:outline-none focus:border-cyan-400"
                  >
                    <option value="">নিজে (My Own Account)</option>
                    {familyMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.relationship}{m.age ? `, ${m.age} yrs` : ''})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Select Date
                </label>
                <input
                  type="date"
                  min={currentClinicDate()}
                  value={selectedDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setSelectedDate(nextDate);
                    setAvailableBookingSlots([]);
                    setSelectedSlot('');
                    setAvailabilityLoading(true);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Available Time Slots
                </label>
                {availabilityLoading ? <p className="text-[11px] text-slate-400">Checking booked times…</p> : bookingSlots.length ? <div className="grid grid-cols-2 gap-2">
                  {bookingSlots.map((trimmed) => {
                    const isSelected = selectedSlot === trimmed;
                    return (
                      <button
                        key={trimmed}
                        type="button"
                        onClick={() => setSelectedSlot(trimmed)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                          isSelected
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/20'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {trimmed}
                      </button>
                    );
                  })}
                </div> : <p className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] text-amber-200">No consultation slots are available for this day. Choose another date.</p>}
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Problem / Symptoms (Optional)
                </label>
                <textarea
                  rows={2}
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  placeholder="e.g. Occasional chest tightness and shortness of breath"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5 flex items-center justify-between text-xs">
                <span className="text-slate-400">Consultation Fee</span>
                <span className="font-bold text-emerald-400 text-sm">
                  {formatCurrencyBDT(bookingDoc.consultationFee)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingDoc(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingLoading || availabilityLoading || !selectedSlot || bookingSlots.length === 0}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {bookingLoading ? 'Reserving...' : 'Confirm Reservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DoctorsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading doctor finder...</div>}>
      <DoctorsContent />
    </Suspense>
  );
}
