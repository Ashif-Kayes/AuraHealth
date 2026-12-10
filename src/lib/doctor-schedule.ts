export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export type WeekDay = (typeof WEEK_DAYS)[number];
export type WeeklySchedule = Record<WeekDay, string[]>;
export const CLINIC_TIME_ZONE = 'Asia/Dhaka';

export function currentClinicDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CLINIC_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function emptyWeeklySchedule(): WeeklySchedule {
  const schedule = {} as WeeklySchedule;
  WEEK_DAYS.forEach((day) => { schedule[day] = []; });
  return schedule;
}

function normalizeDay(value: string): WeekDay | null {
  const match = WEEK_DAYS.find((day) => day.toLowerCase() === value.trim().toLowerCase() || day.slice(0, 3).toLowerCase() === value.trim().toLowerCase());
  return match || null;
}

export function parseDoctorSchedule(timeSlots?: string | null, availableDays?: string | null): WeeklySchedule {
  const schedule = emptyWeeklySchedule();
  if (!timeSlots) return schedule;

  try {
    const parsed = JSON.parse(timeSlots);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const [dayName, slots] of Object.entries(parsed)) {
        const day = normalizeDay(dayName);
        if (day && Array.isArray(slots)) {
          schedule[day] = Array.from(new Set(slots.filter((slot): slot is string => typeof slot === 'string').map((slot) => slot.trim()).filter(Boolean)));
        }
      }
      return schedule;
    }
  } catch {
    // Legacy rows stored a comma-separated set of slots shared by each available day.
  }

  const slots = timeSlots.split(',').map((slot) => slot.trim()).filter(Boolean);
  const days = (availableDays || '').split(',').map(normalizeDay).filter((day): day is WeekDay => Boolean(day));
  for (const day of days) schedule[day] = slots;
  return schedule;
}

export function weekDayForDate(date: string): WeekDay | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) return null;
  const day = parsedDate.getUTCDay();
  return WEEK_DAYS[(day + 6) % 7];
}

export function isDoctorOnLeave(timeSlots?: string | null): boolean {
  if (!timeSlots) return false;
  try {
    const parsed = JSON.parse(timeSlots);
    return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed._onLeave === true);
  } catch {
    return false;
  }
}

export function serializeDoctorSchedule(schedule: WeeklySchedule, onLeave = false): string {
  return JSON.stringify({
    ...schedule,
    _onLeave: Boolean(onLeave),
  });
}

export function availableDayNames(schedule: WeeklySchedule): WeekDay[] {
  return WEEK_DAYS.filter((day) => schedule[day].length > 0);
}

export const SLOT_DURATION_MINUTES = 60;

/**
 * Parses an appointment date (`YYYY-MM-DD`) and slot label (`10:00 AM`) in `Asia/Dhaka` (`+06:00`).
 */
export function parseAppointmentSlotDateTime(dateStr: string, timeSlot: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const match = timeSlot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;

  let hour = Number(match[1]) % 12;
  const minute = Number(match[2]);
  if (match[3].toUpperCase() === 'PM') hour += 12;

  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  const parsed = new Date(`${dateStr}T${hh}:${mm}:00+06:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export type ConsultationAccessCode =
  | 'LIVE_WINDOW'
  | 'PENDING_APPROVAL'
  | 'DOCTOR_ON_LEAVE'
  | 'TOO_EARLY'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'INVALID_SLOT';

export interface ConsultationAccessStatus {
  code: ConsultationAccessCode;
  canJoin: boolean;
  doctorOnLeave: boolean;
  startsAtIso: string | null;
  endsAtIso: string | null;
  countdownText: string;
  headline: string;
  message: string;
}

export function formatRemainingDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60_000));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getConsultationAccessStatus(
  appointmentDate: string,
  timeSlot: string,
  doctorTimeSlotsJson?: string | null,
  status = 'CONFIRMED',
  slotDurationMinutes = SLOT_DURATION_MINUTES,
  now = new Date()
): ConsultationAccessStatus {
  const doctorOnLeave = isDoctorOnLeave(doctorTimeSlotsJson);
  const start = parseAppointmentSlotDateTime(appointmentDate, timeSlot);
  const end = start ? new Date(start.getTime() + slotDurationMinutes * 60_000) : null;
  const startsAtIso = start ? start.toISOString() : null;
  const endsAtIso = end ? end.toISOString() : null;

  if (status === 'CANCELLED') {
    return {
      code: 'CANCELLED',
      canJoin: false,
      doctorOnLeave,
      startsAtIso,
      endsAtIso,
      countdownText: '',
      headline: 'Appointment Declined / Cancelled',
      message: 'এই অ্যাপয়েন্টমেন্টটি বাতিল বা ডিক্লাইন করা হয়েছে।',
    };
  }

  if (status === 'PENDING') {
    return {
      code: 'PENDING_APPROVAL',
      canJoin: false,
      doctorOnLeave,
      startsAtIso,
      endsAtIso,
      countdownText: 'Awaiting Confirmation',
      headline: 'ডাক্তারের কনফার্মেশনের জন্য অপেক্ষমান',
      message: `আপনার বুকিং রিকোয়েস্ট, প্রোফাইল ও পূর্বের প্রেসক্রিপশন ডাক্তারের কাছে পাঠানো হয়েছে। ডাক্তার দেখে কনফার্ম করলে ${appointmentDate} (${timeSlot})-এ কল চালু হবে।`,
    };
  }

  if (doctorOnLeave) {
    return {
      code: 'DOCTOR_ON_LEAVE',
      canJoin: false,
      doctorOnLeave: true,
      startsAtIso,
      endsAtIso,
      countdownText: '',
      headline: 'ডাক্তার ছুটিতে (On Leave) আছেন',
      message: `ডাক্তার বর্তমানে ছুটিতে আছেন, তাই ${appointmentDate} (${timeSlot})-এর ভিডিও কল ও চ্যাট সাময়িকভাবে বন্ধ আছে।`,
    };
  }

  if (!start || !end) {
    return {
      code: 'INVALID_SLOT',
      canJoin: false,
      doctorOnLeave: false,
      startsAtIso: null,
      endsAtIso: null,
      countdownText: '',
      headline: 'Invalid Time Slot',
      message: 'এই অ্যাপয়েন্টমেন্টের সময় সঠিকভাবে নির্ধারিত নেই।',
    };
  }

  const nowMs = now.getTime();
  if (nowMs < start.getTime()) {
    const countdown = formatRemainingDuration(start.getTime() - nowMs);
    return {
      code: 'TOO_EARLY',
      canJoin: false,
      doctorOnLeave: false,
      startsAtIso,
      endsAtIso,
      countdownText: `Starts in ${countdown}`,
      headline: `${timeSlot}-এ জয়েন করুন`,
      message: `ভিডিও কল ও চ্যাট শুধুমাত্র নির্ধারিত সময়ে (${appointmentDate}, ${timeSlot}) চালু হবে।`,
    };
  }

  if (nowMs > end.getTime()) {
    return {
      code: 'EXPIRED',
      canJoin: false,
      doctorOnLeave: false,
      startsAtIso,
      endsAtIso,
      countdownText: 'Ended',
      headline: 'নির্ধারিত সময় শেষ হয়েছে',
      message: `${appointmentDate}, ${timeSlot}-এর স্লট শেষ হয়ে গেছে। কথা বলতে নতুন অ্যাভেইলেবল স্লট বুক করুন।`,
    };
  }

  const left = formatRemainingDuration(end.getTime() - nowMs);
  return {
    code: 'LIVE_WINDOW',
    canJoin: true,
    doctorOnLeave: false,
    startsAtIso,
    endsAtIso,
    countdownText: `${left} left`,
    headline: 'Live Slot Active',
    message: `এখন আপনার নির্ধারিত স্লট (${timeSlot}) চলছে।`,
  };
}

export function isSlotBookableAtTime(dateStr: string, timeSlot: string, now = new Date()): boolean {
  const start = parseAppointmentSlotDateTime(dateStr, timeSlot);
  if (!start) return false;
  // A slot remains bookable until the end of its window (or past slots on today's date are filtered out)
  return start.getTime() + SLOT_DURATION_MINUTES * 60_000 > now.getTime();
}
