import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { availableDayNames, parseDoctorSchedule, WEEK_DAYS, WeeklySchedule } from '@/lib/doctor-schedule';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only signed-in doctors can manage their profile.' }, { status: 403 });
    }

    const profile = await prisma.doctorProfile.findUnique({ where: { id: user.doctorProfile.id } });
    if (!profile) return NextResponse.json({ error: 'Doctor profile not found.' }, { status: 404 });

    return NextResponse.json({
      profile: {
        consultationFee: profile.consultationFee,
        schedule: parseDoctorSchedule(profile.timeSlots, profile.availableDays),
      },
    });
  } catch (error) {
    console.error('Load doctor profile settings error:', error);
    return NextResponse.json({ error: 'Failed to load doctor profile settings.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only signed-in doctors can update their profile.' }, { status: 403 });
    }

    const body = await req.json();
    const fee = Number(body.consultationFee);
    if (!Number.isFinite(fee) || fee < 0 || fee > 1_000_000) {
      return NextResponse.json({ error: 'Enter a valid consultation fee.' }, { status: 400 });
    }

    if (!body.schedule || typeof body.schedule !== 'object' || Array.isArray(body.schedule)) {
      return NextResponse.json({ error: 'Provide available time slots for each day.' }, { status: 400 });
    }

    const schedule = {} as WeeklySchedule;
    const timePattern = /^(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)$/i;
    for (const day of WEEK_DAYS) {
      const slots = body.schedule[day];
      if (!Array.isArray(slots) || slots.length > 20 || slots.some((slot: unknown) => typeof slot !== 'string' || !timePattern.test(slot.trim()))) {
        return NextResponse.json({ error: `Check the time slots entered for ${day}.` }, { status: 400 });
      }
      schedule[day] = Array.from(new Set(slots.map((slot: string) => slot.trim().replace(/\s?(am|pm)$/i, (period) => ` ${period.trim().toUpperCase()}`))));
    }

    const profile = await prisma.doctorProfile.update({
      where: { id: user.doctorProfile.id },
      data: {
        consultationFee: fee,
        availableDays: availableDayNames(schedule).join(', '),
        timeSlots: JSON.stringify(schedule),
      },
      select: { id: true, consultationFee: true, availableDays: true, timeSlots: true },
    });

    return NextResponse.json({
      success: true,
      profile: { consultationFee: profile.consultationFee, schedule: parseDoctorSchedule(profile.timeSlots, profile.availableDays) },
    });
  } catch (error) {
    console.error('Update doctor profile settings error:', error);
    return NextResponse.json({ error: 'Failed to save doctor profile settings.' }, { status: 500 });
  }
}
