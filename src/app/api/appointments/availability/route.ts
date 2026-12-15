import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  getDoctorBookingSettings,
  isDoctorOnLeave,
  isSlotBookableAtTime,
  parseDoctorSchedule,
  parseSlotTokenLabel,
  weekDayForDate,
} from '@/lib/doctor-schedule';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const doctorId = searchParams.get('doctorId');
    const date = searchParams.get('date');
    const day = date ? weekDayForDate(date) : null;
    if (!doctorId || !date || !day) {
      return NextResponse.json({ error: 'A valid doctor and date are required.' }, { status: 400 });
    }

    const doctor = await prisma.doctorProfile.findFirst({
      where: { id: doctorId, verificationStatus: 'VERIFIED' },
      select: { id: true, timeSlots: true, availableDays: true, consultationFee: true },
    });
    if (!doctor) return NextResponse.json({ error: 'Doctor not found.' }, { status: 404 });

    const settings = getDoctorBookingSettings(doctor.timeSlots);

    if (isDoctorOnLeave(doctor.timeSlots)) {
      return NextResponse.json({
        availableSlots: [],
        slotDetails: {},
        bookingMode: settings.bookingMode,
        maxPerSlot: settings.maxPerSlot,
        slotDurationMinutes: settings.slotDurationMinutes,
        consultationFee: doctor.consultationFee,
        isOnLeave: true,
      });
    }

    const appointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: date,
        status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] },
      },
      select: { timeSlot: true, status: true },
    });

    const schedule = parseDoctorSchedule(doctor.timeSlots, doctor.availableDays);
    const slotSerials = new Map<string, Set<number>>();
    const slotCounts = new Map<string, number>();

    for (const apt of appointments) {
      const parsed = parseSlotTokenLabel(apt.timeSlot);
      if (!parsed.baseSlot) continue;
      slotCounts.set(parsed.baseSlot, (slotCounts.get(parsed.baseSlot) || 0) + 1);
      const set = slotSerials.get(parsed.baseSlot) || new Set<number>();
      set.add(parsed.serialNumber ?? 1);
      slotSerials.set(parsed.baseSlot, set);
    }

    const now = new Date();
    const slotDetails: Record<
      string,
      { bookedCount: number; maxPerSlot: number; nextSerial: number | null; isFull: boolean }
    > = {};
    const availableSlots: string[] = [];
    const bookedSlots: string[] = [];

    for (const slot of schedule[day]) {
      const bookableTime = isSlotBookableAtTime(date, slot, now, doctor.timeSlots);
      if (!bookableTime) continue;

      const bookedCount = slotCounts.get(slot) || 0;
      const usedSet = slotSerials.get(slot) || new Set<number>();
      let nextSerial: number | null = null;
      for (let k = 1; k <= settings.maxPerSlot; k++) {
        if (!usedSet.has(k)) {
          nextSerial = k;
          break;
        }
      }
      const isFull = bookedCount >= settings.maxPerSlot || nextSerial === null;
      slotDetails[slot] = {
        bookedCount,
        maxPerSlot: settings.maxPerSlot,
        nextSerial,
        isFull,
      };
      if (isFull) {
        bookedSlots.push(slot);
      } else {
        availableSlots.push(slot);
      }
    }

    return NextResponse.json({
      availableSlots,
      bookedSlots,
      slotDetails,
      bookingMode: settings.bookingMode,
      maxPerSlot: settings.maxPerSlot,
      slotDurationMinutes: settings.slotDurationMinutes,
      consultationFee: doctor.consultationFee,
      isOnLeave: false,
    });
  } catch (error) {
    console.error('Load appointment availability error:', error);
    return NextResponse.json({ error: 'Failed to load available appointment times.' }, { status: 500 });
  }
}
