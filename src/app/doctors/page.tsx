'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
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
  FileText,
  Upload,
  X,
} from 'lucide-react';
import { DoctorProfileData, FamilyMemberData, PrescriptionData } from '@/lib/types';
import { formatCurrencyBDT } from '@/lib/utils';
import BackButton from '@/components/BackButton';
import {
  currentClinicDate,
  DEFAULT_SLOT_DURATION_MINUTES,
  formatSlotDurationLabel,
  formatSlotTimeRange,
  parseDoctorSchedule,
  weekDayForDate,
} from '@/lib/doctor-schedule';
import { FAMILY_PROFILE_CHANGE_EVENT, getActiveFamilyProfile } from '@/lib/family-profile';

function DoctorsContent() {
  const searchParams = useSearchParams();
  const initialDepartment = searchParams.get('department') || 'ALL';

  const [allDoctors, setAllDoctors] = useState<DoctorProfileData[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [familyMembers, setFamilyMembers] = useState<FamilyMemberData[]>([]);
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState<string>('');
  // Filters (FR-07)
  const [department, setDepartment] = useState(initialDepartment);
  const [searchQuery, setSearchQuery] = useState('');
  const [maxFee, setMaxFee] = useState<string>('ALL');
  const [minRating, setMinRating] = useState<string>('0');

  // Booking Modal State (FR-08, NFR-03)
  const [bookingDoc, setBookingDoc] = useState<DoctorProfileData | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => currentClinicDate());
  const [selectedSlot, setSelectedSlot] = useState('');
  const [availableBookingSlots, setAvailableBookingSlots] = useState<string[]>([]);
  const [slotDetails, setSlotDetails] = useState<
    Record<string, { bookedCount: number; maxPerSlot: number; nextSerial: number | null; isFull: boolean }>
  >({});
  const [bookingDocMode, setBookingDocMode] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [bookingSlotDuration, setBookingSlotDuration] = useState<number>(DEFAULT_SLOT_DURATION_MINUTES);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [problemDescription, setProblemDescription] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  // Prior Prescriptions & Uploaded Attachments for Doctor Review
  const [patientPrescriptions, setPatientPrescriptions] = useState<PrescriptionData[]>([]);
  const [selectedRxIds, setSelectedRxIds] = useState<string[]>([]);
  const [uploadedRxFiles, setUploadedRxFiles] = useState<Array<{ title: string; fileUrl: string; fileType: string }>>([]);

  const fetchDoctors = async () => {
    try {
      const res = await fetch('/api/doctors', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.doctors)) {
        setAllDoctors(data.doctors);
        try {
          sessionStorage.setItem('aura_cached_doctors', JSON.stringify(data.doctors));
        } catch {}
      }
    } catch (err) {
      console.error('Fetch doctors error:', err);
    } finally {
      setLoadingDoctors(false);
    }
  };

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem('aura_cached_doctors');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAllDoctors(parsed);
          setLoadingDoctors(false);
        }
      }
    } catch {}
    fetchDoctors();
  }, []);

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
        return {
          slots: data.availableSlots as string[],
          details: (data.slotDetails || {}) as Record<
            string,
            { bookedCount: number; maxPerSlot: number; nextSerial: number | null; isFull: boolean }
          >,
          mode: (data.bookingMode === 'MANUAL' ? 'MANUAL' : 'AUTO') as 'AUTO' | 'MANUAL',
          duration: typeof data.slotDurationMinutes === 'number' ? data.slotDurationMinutes : DEFAULT_SLOT_DURATION_MINUTES,
          fee: data.consultationFee as number,
        };
      })
      .then(({ slots, details, mode, duration, fee }) => {
        if (cancelled) return;
        setAvailableBookingSlots(slots);
        setSlotDetails(details);
        setBookingDocMode(mode);
        setBookingSlotDuration(duration);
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

  useEffect(() => {
    if (!bookingDoc) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBookingDoc(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [bookingDoc]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (allDoctors.length === 0) {
      fetchDoctors();
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setDepartment('ALL');
    setMaxFee('ALL');
    setMinRating('0');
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
    setProblemDescription('');
    setSelectedRxIds([]);
    setUploadedRxFiles([]);

    fetch('/api/prescriptions', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.prescriptions) {
          setPatientPrescriptions(data.prescriptions);
        }
      })
      .catch(() => {});
  };

  const handleUploadOldRx = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.slice(0, 4).forEach((file) => {
      const isImg =
        file.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|svg|heic|heif|avif)$/i.test(file.name);
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      if (!isImg && !isPdf) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadedRxFiles((prev) => [
            ...prev.slice(0, 5),
            { title: file.name, fileUrl: reader.result as string, fileType: file.type || 'image/jpeg' },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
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
          submittedPrescriptionIds: selectedRxIds,
          submittedAttachments: uploadedRxFiles,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || 'Failed to send appointment request.');
        return;
      }

      setBookingSuccess(
        data.message || 'Booking submitted! Check your Dashboard or Profile Requests for live status.'
      );
      try {
        sessionStorage.removeItem(`aura_cached_appointments_${selectedFamilyMemberId || 'SELF'}`);
      } catch {}
      window.dispatchEvent(new Event('aura_appointments_updated'));
      setTimeout(() => {
        setBookingDoc(null);
        setBookingSuccess('');
      }, 1200);
    } catch (err: unknown) {
      setBookingError(err instanceof Error ? err.message : 'Error sending appointment request');
    } finally {
      setBookingLoading(false);
    }
  };

  const departmentsList = useMemo(() => {
    const defaults = [
      'ALL',
      'Medicine',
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
      'General Surgery',
      'Ophthalmology',
      'Pulmonology',
    ];
    const extra = allDoctors
      .map((d) => d.department?.trim())
      .filter((d): d is string => Boolean(d) && !defaults.some((item) => item.toLowerCase() === d.toLowerCase()));
    return [...defaults, ...Array.from(new Set(extra))];
  }, [allDoctors]);

  const doctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const maxFeeNum = maxFee !== 'ALL' ? Number(maxFee) : null;
    const minRatingNum = minRating !== '0' ? Number(minRating) : 0;

    const list = allDoctors.filter((doc) => {
      if (department !== 'ALL') {
        const depMatch =
          doc.department?.toLowerCase().includes(department.toLowerCase()) ||
          doc.specialization?.toLowerCase().includes(department.toLowerCase());
        if (!depMatch) return false;
      }

      if (maxFeeNum !== null && !Number.isNaN(maxFeeNum) && doc.consultationFee > maxFeeNum) {
        return false;
      }

      if (minRatingNum > 0 && doc.rating < minRatingNum) {
        return false;
      }

      if (terms.length > 0) {
        const haystack = [
          doc.user?.name,
          doc.specialization,
          doc.department,
          doc.hospital,
          doc.degrees,
          doc.bmdcRegNum,
          doc.bio,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!terms.every((t) => haystack.includes(t))) {
          return false;
        }
      }

      return true;
    });

    if (!q) return list;

    return [...list].sort((a, b) => {
      const aName = (a.user?.name || '').toLowerCase();
      const bName = (b.user?.name || '').toLowerCase();
      const aScore = aName.startsWith(q) ? 3 : aName.includes(q) ? 2 : 1;
      const bScore = bName.startsWith(q) ? 3 : bName.includes(q) ? 2 : 1;
      if (aScore !== bScore) return bScore - aScore;
      return b.rating - a.rating;
    });
  }, [allDoctors, department, maxFee, minRating, searchQuery]);

  const hasActiveFilter = Boolean(searchQuery.trim() || department !== 'ALL' || maxFee !== 'ALL' || minRating !== '0');

  const selectedBookingDay = weekDayForDate(selectedDate);
  const bookingSlots = bookingDoc && selectedBookingDay ? availableBookingSlots : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <BackButton label="Back to Dashboard" href="/dashboard" />
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 sm:p-6 rounded-3xl glass-card border border-white/10 bg-slate-900/60">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Find Doctors</h1>
          <p className="text-xs text-slate-400 mt-1">Book BMDC verified specialists with real-time slots.</p>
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
              placeholder="Search by doctor name, department, hospital, or BMDC..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-sm focus:outline-none focus:border-cyan-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-2.5 p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl font-bold text-xs bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors shadow-md shadow-cyan-500/20 cursor-pointer"
          >
            Search
          </button>
        </form>

        {/* Filter Badges & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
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
              <option value="ALL">All Fees</option>
              <option value="500">Under ৳500</option>
              <option value="800">Under ৳800</option>
              <option value="1000">Under ৳1,000</option>
              <option value="1500">Under ৳1,500</option>
              <option value="2000">Under ৳2,000</option>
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

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-[11px] font-semibold text-slate-400">
              {loadingDoctors ? 'Loading...' : `${doctors.length} doctor${doctors.length === 1 ? '' : 's'} found`}
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Doctor Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loadingDoctors ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="p-5 rounded-2xl glass-card border border-white/10 animate-pulse space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-white/10" />
                <div className="space-y-2 flex-1">
                  <div className="h-3.5 w-28 rounded bg-white/10" />
                  <div className="h-3 w-20 rounded bg-white/10" />
                </div>
              </div>
              <div className="h-3 w-full rounded bg-white/5" />
              <div className="h-9 w-24 rounded-xl bg-white/10 ml-auto" />
            </div>
          ))
        ) : doctors.length > 0 ? (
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
        <div
          onClick={() => !bookingLoading && setBookingDoc(null)}
          className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[86dvh] sm:max-h-[90vh] flex flex-col rounded-3xl glass-card border border-white/20 bg-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/10">
              <div>
                <h3 className="text-base font-bold text-white">Book Appointment Slot</h3>
                <p className="text-xs text-slate-400">
                  {bookingDoc.user?.name} ({bookingDoc.specialization})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingDoc(null)}
                aria-label="Close booking modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(bookingError || bookingSuccess) && (
              <div className="shrink-0 px-4 sm:px-5 pt-3 space-y-2">
                {bookingError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{bookingError}</span>
                  </div>
                )}

                {bookingSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{bookingSuccess}</span>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleBookAppointment} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-4 sm:px-5 py-3.5 space-y-3.5">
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
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Available Sessions ({formatSlotDurationLabel(bookingSlotDuration)} Window · Token Queue)
                  </label>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                      bookingDocMode === 'AUTO'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {bookingDocMode === 'AUTO' ? '⚡ Instant Auto-Confirm' : '🛡️ Doctor Review'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2">
                  প্রতিটি স্লটের সময়কাল {formatSlotDurationLabel(bookingSlotDuration)} — এই সময়ের মধ্যে সিরিয়াল টোকেন অনুযায়ী ভিডিও কলে কথা বলতে পারবেন।
                </p>
                {availabilityLoading ? <p className="text-[11px] text-slate-400">Checking booked tokens…</p> : bookingSlots.length ? <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {bookingSlots.map((trimmed) => {
                    const isSelected = selectedSlot === trimmed;
                    const detail = slotDetails[trimmed];
                    const rangeLabel = formatSlotTimeRange(trimmed, bookingSlotDuration);
                    return (
                      <button
                        key={trimmed}
                        type="button"
                        onClick={() => setSelectedSlot(trimmed)}
                        className={`py-2 px-3 rounded-xl text-left border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/20'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <div className="text-xs font-bold">{rangeLabel}</div>
                        {detail && (
                          <div className={`text-[10px] ${isSelected ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
                            {detail.bookedCount}/{detail.maxPerSlot} booked · Next Token #{detail.nextSerial}
                          </div>
                        )}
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

              {/* Prior Prescriptions & Old Reports Submission */}
              <div className="space-y-2 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Prior Prescriptions / Old Rx (Optional)
                  </span>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold cursor-pointer">
                    <Upload className="w-3 h-3" />
                    <span>Upload File</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*,application/pdf,.heic,.heif"
                      className="hidden"
                      onChange={handleUploadOldRx}
                    />
                  </label>
                </div>

                {patientPrescriptions.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                    {patientPrescriptions.map((rx) => {
                      const checked = selectedRxIds.includes(rx.id);
                      return (
                        <label
                          key={rx.id}
                          className="flex items-center gap-2 p-2 rounded-lg bg-white/5 border border-white/5 text-[11px] text-slate-300 cursor-pointer hover:bg-white/10"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedRxIds((prev) =>
                                checked ? prev.filter((id) => id !== rx.id) : [...prev, rx.id]
                              )
                            }
                            className="accent-emerald-500"
                          />
                          <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate font-semibold">{rx.diagnosis}</span>
                          <span className="text-slate-500 ml-auto shrink-0">
                            {new Date(rx.createdAt).toLocaleDateString()}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {uploadedRxFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {uploadedRxFiles.map((file, idx) => (
                      <span
                        key={`${file.title}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-medium"
                      >
                        <span className="truncate max-w-[140px]">{file.title}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setUploadedRxFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="hover:text-rose-400 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              </div>

              <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-white/10 bg-slate-950/90 space-y-2.5">
                <div className="px-3 py-2.5 rounded-xl bg-slate-900/80 border border-white/10 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Consultation Fee</span>
                  <span className="font-bold text-emerald-400 text-sm">
                    {formatCurrencyBDT(bookingDoc.consultationFee)}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setBookingDoc(null)}
                    className="px-4 py-2.5 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingLoading || availabilityLoading || !selectedSlot || bookingSlots.length === 0}
                    className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {bookingLoading
                      ? 'Confirming...'
                      : bookingDocMode === 'AUTO'
                        ? 'Confirm Book'
                        : 'Send Booking Request'}
                  </button>
                </div>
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
