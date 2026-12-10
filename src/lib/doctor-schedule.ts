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
