import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { currentClinicDate, isDoctorOnLeave, isSlotBookableAtTime, parseDoctorSchedule, weekDayForDate } from '@/lib/doctor-schedule';
import { resolveOwnedFamilyMemberId } from '@/lib/family-server';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rawFamilyMemberId = searchParams.get('familyMemberId');

    let appointments = [];

    if (user.role === 'DOCTOR' && user.doctorProfile) {
      appointments = await prisma.appointment.findMany({
        where: { doctorId: user.doctorProfile.id },
        include: {
          patient: {
            select: { id: true, name: true, email: true, phone: true, avatar: true },
          },
          doctor: {
            select: {
              id: true,
              specialization: true,
              timeSlots: true,
              availableDays: true,
              user: { select: { name: true } },
            },
          },
          familyMember: {
            select: {
              id: true,
              name: true,
              relationship: true,
              age: true,
              bloodGroup: true,
              allergies: true,
              chronicConditions: true,
            },
          },
          prescription: true,
        },
        orderBy: { appointmentDate: 'desc' },
      });
    } else {
      const whereClause: Prisma.AppointmentWhereInput = { patientId: user.id };
      if (rawFamilyMemberId !== null) {
        const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
        if (!resolved.ok) {
          return NextResponse.json({ error: resolved.error }, { status: resolved.status });
        }
        whereClause.familyMemberId = resolved.familyMemberId;
      }

      // Patient appointments
      appointments = await prisma.appointment.findMany({
        where: whereClause,
        include: {
          doctor: {
            include: {
              user: {
                select: { name: true, avatar: true },
              },
            },
          },
          familyMember: {
            select: {
              id: true,
              name: true,
              relationship: true,
              age: true,
              bloodGroup: true,
              allergies: true,
              chronicConditions: true,
            },
          },
          prescription: true,
        },
        orderBy: { appointmentDate: 'desc' },
      });
    }

    return NextResponse.json({ appointments });
  } catch (error: unknown) {
    console.error('Fetch appointments error:', error);
    return NextResponse.json({ error: 'Failed to retrieve appointments' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }
    if (user.role !== 'PATIENT') {
      return NextResponse.json({ error: 'Only patients can book appointments.' }, { status: 403 });
    }

    const body: unknown = await req.json();
    if (!isRecord(body)) return NextResponse.json({ error: 'Invalid booking request.' }, { status: 400 });
    const doctorId = body.doctorId;
    const appointmentDate = body.appointmentDate;
    const timeSlot = body.timeSlot;
    const problemDescription = body.problemDescription;
    const consultationType = body.consultationType ?? 'VIDEO';
    const rawFamilyMemberId = typeof body.familyMemberId === 'string' ? body.familyMemberId : null;

    const resolvedFamily = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
    if (!resolvedFamily.ok) {
      return NextResponse.json({ error: resolvedFamily.error }, { status: resolvedFamily.status });
    }

    if (typeof doctorId !== 'string' || !doctorId || typeof appointmentDate !== 'string' || typeof timeSlot !== 'string' || !timeSlot.trim()) {
      return NextResponse.json(
        { error: 'Doctor ID, appointment date, and time slot are required.' },
        { status: 400 }
      );
    }
    if ((consultationType !== 'VIDEO' && consultationType !== 'IN_PERSON') || (problemDescription !== undefined && problemDescription !== null && typeof problemDescription !== 'string')) {
      return NextResponse.json({ error: 'Invalid consultation details.' }, { status: 400 });
    }

    // Verify doctor exists and is VERIFIED
    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: doctorId },
      include: { user: true },
    });

    if (!doctor || doctor.verificationStatus !== 'VERIFIED') {
      return NextResponse.json(
        { error: 'Selected doctor is not available for booking.' },
        { status: 400 }
      );
    }

    const appointmentDay = weekDayForDate(appointmentDate);
    if (!appointmentDay) {
      return NextResponse.json({ error: 'Enter a valid appointment date.' }, { status: 400 });
    }
    if (appointmentDate < currentClinicDate()) {
      return NextResponse.json({ error: 'Appointments cannot be booked for a past date.' }, { status: 400 });
    }
    if (isDoctorOnLeave(doctor.timeSlots)) {
      return NextResponse.json(
        { error: 'This doctor has temporarily paused bookings (On Leave). Please choose another date or doctor.' },
        { status: 400 }
      );
    }
    const schedule = parseDoctorSchedule(doctor.timeSlots, doctor.availableDays);
    if (!schedule[appointmentDay].includes(timeSlot.trim())) {
      return NextResponse.json(
        { error: `That time is not available on ${appointmentDay}. Please choose an available slot.` },
        { status: 400 }
      );
    }
    if (!isSlotBookableAtTime(appointmentDate, timeSlot)) {
      return NextResponse.json(
        { error: 'That time slot has already ended. Please choose an upcoming time slot.' },
        { status: 400 }
      );
    }

    // Prevent doctor from booking with themselves
    if (doctor.userId === user.id) {
      return NextResponse.json(
        { error: 'You cannot book an appointment with yourself.' },
        { status: 400 }
      );
    }

    // NFR-03 & FR-08: Check for duplicate booking slot atomically
    const existingBooking = await prisma.appointment.findFirst({
      where: {
        doctorId,
        appointmentDate,
        timeSlot: timeSlot.trim(),
        status: { in: ['CONFIRMED', 'PENDING'] },
      },
    });

    if (existingBooking) {
      // NFR-15: Operational audit log for booking conflict
      await prisma.auditLog.create({
        data: {
          action: 'APPOINTMENT_SLOT_CONFLICT',
          actorRole: user.role,
          details: `Booking collision for Doctor ID ${doctorId} on ${appointmentDate} at ${timeSlot} by User ${user.id}.`,
        },
      });

      return NextResponse.json(
        { error: 'This time slot has already been booked. Please choose another available slot.' },
        { status: 409 }
      );
    }

    const meetingRoomId = `aura-room-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const appointment = await prisma.appointment.create({
      data: {
        patientId: user.id,
        familyMemberId: resolvedFamily.familyMemberId,
        doctorId,
        appointmentDate,
        timeSlot,
        status: 'CONFIRMED',
        consultationType,
        consultationFee: doctor.consultationFee,
        isPaid: true,
        problemDescription: typeof problemDescription === 'string' && problemDescription.trim().slice(0, 2000) || 'Online Medical Consultation',
        meetingRoomId,
      },
      include: {
        doctor: {
          include: {
            user: { select: { name: true } },
          },
        },
        familyMember: {
          select: {
            id: true,
            name: true,
            relationship: true,
            age: true,
            bloodGroup: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      appointment,
      message: 'Appointment booked successfully!',
    });
  } catch (error: unknown) {
    console.error('Book appointment error:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      // Unique constraint violation on [doctorId, appointmentDate, timeSlot]
      return NextResponse.json(
        { error: 'Slot conflict: This slot was just reserved by another patient.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'Failed to book appointment.' }, { status: 500 });
  }
}
