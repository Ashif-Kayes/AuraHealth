import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isDoctorOnLeave, isSlotBookableAtTime, parseDoctorSchedule, weekDayForDate } from '@/lib/doctor-schedule';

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

    if (isDoctorOnLeave(doctor.timeSlots)) {
      return NextResponse.json({
        availableSlots: [],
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
      select: { timeSlot: true },
    });
    const schedule = parseDoctorSchedule(doctor.timeSlots, doctor.availableDays);
    const occupiedSlots = new Set(appointments.map((appointment) => appointment.timeSlot));
    const now = new Date();
    return NextResponse.json({
      availableSlots: schedule[day].filter((slot) => !occupiedSlots.has(slot) && isSlotBookableAtTime(date, slot, now)),
      consultationFee: doctor.consultationFee,
      isOnLeave: false,
    });
  } catch (error) {
    console.error('Load appointment availability error:', error);
    return NextResponse.json({ error: 'Failed to load available appointment times.' }, { status: 500 });
  }
}
