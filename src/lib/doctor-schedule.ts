export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export type WeekDay = (typeof WEEK_DAYS)[number];
export type WeeklySchedule = Record<WeekDay, string[]>;
export type BookingMode = 'AUTO' | 'MANUAL';
export const CLINIC_TIME_ZONE = 'Asia/Dhaka';
export const DEFAULT_MAX_PER_SLOT = 8;
export const DEFAULT_SLOT_DURATION_MINUTES = 120;

export interface DoctorBookingSettings {
  onLeave: boolean;
  bookingMode: BookingMode;
  maxPerSlot: number;
  slotDurationMinutes: number;
}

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

export function getDoctorBookingSettings(timeSlots?: string | null): DoctorBookingSettings {
  const defaults: DoctorBookingSettings = {
    onLeave: false,
    bookingMode: 'AUTO',
    maxPerSlot: DEFAULT_MAX_PER_SLOT,
    slotDurationMinutes: DEFAULT_SLOT_DURATION_MINUTES,
  };
  if (!timeSlots) return defaults;
  try {
    const parsed = JSON.parse(timeSlots);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
    const rawMax = Number(parsed._maxPerSlot);
    const maxPerSlot = Number.isFinite(rawMax) && rawMax >= 1 && rawMax <= 30 ? Math.floor(rawMax) : DEFAULT_MAX_PER_SLOT;
    const rawDuration = Number(parsed._slotDurationMinutes);
    const slotDurationMinutes =
      Number.isFinite(rawDuration) && rawDuration >= 15 && rawDuration <= 720
        ? Math.floor(rawDuration)
        : DEFAULT_SLOT_DURATION_MINUTES;
    return {
      onLeave: parsed._onLeave === true,
      bookingMode: parsed._bookingMode === 'MANUAL' ? 'MANUAL' : 'AUTO',
      maxPerSlot,
      slotDurationMinutes,
    };
  } catch {
    return defaults;
  }
}

export function serializeDoctorSchedule(
  schedule: WeeklySchedule,
  options: boolean | Partial<DoctorBookingSettings> = false
): string {
  const opts: Partial<DoctorBookingSettings> =
    typeof options === 'boolean' ? { onLeave: options } : options;
  const rawMax = Number(opts.maxPerSlot);
  const maxPerSlot = Number.isFinite(rawMax) && rawMax >= 1 && rawMax <= 30 ? Math.floor(rawMax) : DEFAULT_MAX_PER_SLOT;
  const rawDuration = Number(opts.slotDurationMinutes);
  const slotDurationMinutes =
    Number.isFinite(rawDuration) && rawDuration >= 15 && rawDuration <= 720
      ? Math.floor(rawDuration)
      : DEFAULT_SLOT_DURATION_MINUTES;
  return JSON.stringify({
    ...schedule,
    _onLeave: Boolean(opts.onLeave),
    _bookingMode: opts.bookingMode === 'MANUAL' ? 'MANUAL' : 'AUTO',
    _maxPerSlot: maxPerSlot,
    _slotDurationMinutes: slotDurationMinutes,
  });
}

export function availableDayNames(schedule: WeeklySchedule): WeekDay[] {
  return WEEK_DAYS.filter((day) => schedule[day].length > 0);
}

export const SLOT_DURATION_MINUTES = DEFAULT_SLOT_DURATION_MINUTES;

export function formatSlotDurationLabel(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '2 hrs';
  if (minutes < 60) return `${minutes} min`;
  const hrs = minutes / 60;
  if (Number.isInteger(hrs)) return `${hrs} hr${hrs > 1 ? 's' : ''}`;
  return `${Number(hrs.toFixed(1))} hrs`;
}

/**
 * Formats a start slot like `"11:00 AM"` into a 2-hour window label like `"11:00 AM – 01:00 PM"`.
 */
export function formatSlotTimeRange(timeSlot: string, durationMinutes = SLOT_DURATION_MINUTES): string {
  const { baseSlot } = parseSlotTokenLabel(timeSlot);
  const match = baseSlot.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return baseSlot;

  let startHour = Number(match[1]) % 12;
  const startMinute = Number(match[2]);
  if (match[3].toUpperCase() === 'PM') startHour += 12;

  const endTotalMinutes = (startHour * 60 + startMinute + durationMinutes) % (24 * 60);
  const endHour24 = Math.floor(endTotalMinutes / 60);
  const endMinute = endTotalMinutes % 60;

  const formatPart = (h24: number, m: number) =>
    `${String(h24 % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;

  return `${formatPart(startHour, startMinute)} – ${formatPart(endHour24, endMinute)}`;
}

export interface ParsedSlotToken {
  baseSlot: string;
  serialNumber: number | null;
  statusTag: 'DECLINED' | 'CANCELLED' | 'COMPLETED' | null;
}

/**
 * Parses stored slot labels like `"05:00 PM"`, `"05:00 PM #3"`, or `"05:00 PM #2 (Cancelled-a1b2)"`.
 */
export function parseSlotTokenLabel(timeSlot: string): ParsedSlotToken {
  const raw = (timeSlot || '').trim();
  const statusTag = raw.includes('(Cancelled-')
    ? 'CANCELLED'
    : raw.includes('(Declined-')
      ? 'DECLINED'
      : raw.includes('(Done-')
        ? 'COMPLETED'
        : null;
  const stripped = raw.replace(/\s*\((Declined|Cancelled|Done)-[^)]+\)/g, '').trim();
  const serialMatch = stripped.match(/^(.*?)\s*#(\d+)$/);
  if (serialMatch) {
    return {
      baseSlot: serialMatch[1].trim(),
      serialNumber: Number(serialMatch[2]),
      statusTag,
    };
  }
  return {
    baseSlot: stripped,
    serialNumber: null,
    statusTag,
  };
}

/**
 * Parses an appointment date (`YYYY-MM-DD`) and slot label (`10:00 AM` or `10:00 AM #2`) in `Asia/Dhaka` (`+06:00`).
 */
export function parseAppointmentSlotDateTime(dateStr: string, timeSlot: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const { baseSlot } = parseSlotTokenLabel(timeSlot);
  const match = baseSlot.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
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
  | 'IN_QUEUE_WAIT'
  | 'PENDING_APPROVAL'
  | 'DOCTOR_ON_LEAVE'
  | 'TOO_EARLY'
  | 'EXPIRED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'INVALID_SLOT';

export interface ConsultationQueueContext {
  isDoctor?: boolean;
  mySerial?: number | null;
  nowServingSerial?: number | null;
  patientsAhead?: number;
  isMyTurn?: boolean;
  isHeld?: boolean;
  extendedMinutes?: number;
}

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
  slotDurationMinutes?: number,
  now = new Date(),
  queueCtx?: ConsultationQueueContext
): ConsultationAccessStatus {
  const settings = getDoctorBookingSettings(doctorTimeSlotsJson);
  const doctorOnLeave = settings.onLeave;
  const effectiveDuration =
    typeof slotDurationMinutes === 'number' && Number.isFinite(slotDurationMinutes) && slotDurationMinutes >= 15
      ? slotDurationMinutes
      : settings.slotDurationMinutes;
  const { baseSlot, serialNumber } = parseSlotTokenLabel(timeSlot);
  const effectiveSerial = queueCtx?.mySerial ?? serialNumber;
  const extraMins = queueCtx?.extendedMinutes && queueCtx.extendedMinutes > 0 ? queueCtx.extendedMinutes : 0;
  const start = parseAppointmentSlotDateTime(appointmentDate, baseSlot);
  const end = start ? new Date(start.getTime() + (effectiveDuration + extraMins) * 60_000) : null;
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

  if (status === 'COMPLETED') {
    return {
      code: 'COMPLETED',
      canJoin: false,
      doctorOnLeave,
      startsAtIso,
      endsAtIso,
      countdownText: 'Completed',
      headline: 'Consultation Completed',
      message: 'এই কনসালটেশনটি সম্পন্ন হয়েছে। প্রেসক্রিপশন ও ৭ দিনের ফলো-আপ চ্যাট ব্যবহার করুন।',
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
      message: `আপনার বুকিং রিকোয়েস্ট, প্রোফাইল ও পূর্বের প্রেসক্রিপশন ডাক্তারের কাছে পাঠানো হয়েছে। ডাক্তার দেখে কনফার্ম করলে ${appointmentDate} (${baseSlot})-এ কল চালু হবে।`,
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
      message: `ডাক্তার বর্তমানে ছুটিতে আছেন, তাই ${appointmentDate} (${baseSlot})-এর ভিডিও কল ও চ্যাট সাময়িকভাবে বন্ধ আছে।`,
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
    const tokenNote = effectiveSerial ? ` (Token #${effectiveSerial})` : '';
    return {
      code: 'TOO_EARLY',
      canJoin: false,
      doctorOnLeave: false,
      startsAtIso,
      endsAtIso,
      countdownText: `Starts in ${countdown}`,
      headline: `${baseSlot}-এ সেশন শুরু হবে${tokenNote}`,
      message: `ভিডিও কল ও চ্যাট নির্ধারিত সময়ে (${appointmentDate}, ${baseSlot})${tokenNote} চালু হবে।`,
    };
  }

  // If queue turn hasn't reached this patient yet (and caller is Patient, not Doctor, and session isn't expired)
  const queueLockedForPatient =
    !queueCtx?.isDoctor &&
    queueCtx !== undefined &&
    queueCtx.isMyTurn === false;

  if (nowMs > end.getTime()) {
    // Allow patient who is CURRENTLY being served right now to finish cleanly without sudden cutoff
    if (queueCtx?.isMyTurn && queueCtx.nowServingSerial === effectiveSerial) {
      const tokenStr = effectiveSerial ? ` · Token #${effectiveSerial}` : '';
      return {
        code: 'LIVE_WINDOW',
        canJoin: true,
        doctorOnLeave: false,
        startsAtIso,
        endsAtIso,
        countdownText: 'Active Call',
        headline: `চলমান কল${tokenStr}`,
        message: 'ডাক্তার এই কলটি চালু রেখেছেন।',
      };
    }
    return {
      code: 'EXPIRED',
      canJoin: false,
      doctorOnLeave: false,
      startsAtIso,
      endsAtIso,
      countdownText: 'Ended',
      headline: 'নির্ধারিত সময় শেষ হয়েছে',
      message: `${appointmentDate}, ${baseSlot}-এর স্লট শেষ হয়ে গেছে। নতুন স্লট বুক করুন অথবা ডাক্তার সেশন এক্সটেন্ড করলে অপেক্ষা করুন।`,
    };
  }

  if (queueLockedForPatient) {
    const nowServing = queueCtx?.nowServingSerial ? `#${queueCtx.nowServingSerial}` : 'Next';
    const myTok = effectiveSerial ? `#${effectiveSerial}` : '#';
    const ahead = queueCtx?.patientsAhead ?? 1;
    const heldMsg = queueCtx?.isHeld
      ? 'আপনাকে সাময়িক Hold-এ রাখা হয়েছে—ডাক্তার পুনরায় কল করলে সাথে সাথেই জয়েন করতে পারবেন।'
      : `আপনার আগে ${ahead} জন রোগী আছেন। ডাক্তার কল করলেই সাথে সাথে জয়েন বাটন চালু হবে!`;
    return {
      code: 'IN_QUEUE_WAIT',
      canJoin: false,
      doctorOnLeave: false,
      startsAtIso,
      endsAtIso,
      countdownText: queueCtx?.isHeld ? 'On Hold' : `Serving ${nowServing}`,
      headline: `ওয়েটিং রুম · এখন দেখছেন Token ${nowServing} (আপনার Token ${myTok})`,
      message: heldMsg,
    };
  }

  const left = formatRemainingDuration(end.getTime() - nowMs);
  const tokenPrefix = effectiveSerial ? `Token #${effectiveSerial} · ` : '';
  return {
    code: 'LIVE_WINDOW',
    canJoin: true,
    doctorOnLeave: false,
    startsAtIso,
    endsAtIso,
    countdownText: `${left} left`,
    headline: queueCtx?.isMyTurn ? `${tokenPrefix}আপনার পালা! ডাক্তার কল করছেন` : 'Live Slot Active',
    message: queueCtx?.isMyTurn
      ? `এখন আপনার পালা (${baseSlot}, Token #${effectiveSerial})। সরাসরি ভিডিও কলে কথা বলুন।`
      : `এখন আপনার নির্ধারিত স্লট (${baseSlot}) চলছে।`,
  };
}

export function isSlotBookableAtTime(
  dateStr: string,
  timeSlot: string,
  now = new Date(),
  doctorTimeSlotsJson?: string | null
): boolean {
  const start = parseAppointmentSlotDateTime(dateStr, timeSlot);
  if (!start) return false;
  const duration = getDoctorBookingSettings(doctorTimeSlotsJson).slotDurationMinutes;
  return start.getTime() + duration * 60_000 > now.getTime();
}
