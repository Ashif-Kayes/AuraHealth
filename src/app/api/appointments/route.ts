import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { parseDoctorSchedule, weekDayForDate } from '@/lib/doctor-schedule';

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let appointments = [];

    if (user.role === 'DOCTOR' && user.doctorProfile) {
      appointments = await prisma.appointment.findMany({
        where: { doctorId: user.doctorProfile.id },
        include: {
          patient: {
            select: { id: true, name: true, email: true, phone: true, avatar: true },
          },
          prescription: true,
        },
        orderBy: { appointmentDate: 'desc' },
      });
    } else {
      // Patient appointments
      appointments = await prisma.appointment.findMany({
        where: { patientId: user.id },
        include: {
          doctor: {
            include: {
              user: {
                select: { name: true, email: true, avatar: true },
              },
            },
          },
          prescription: true,
        },
        orderBy: { appointmentDate: 'desc' },
      });
    }

    return NextResponse.json({ appointments });
  } catch (error: any) {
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

    const body = await req.json();
    const { doctorId, appointmentDate, timeSlot, problemDescription, consultationType = 'VIDEO' } = body;

    if (!doctorId || !appointmentDate || !timeSlot) {
      return NextResponse.json(
        { error: 'Doctor ID, appointment date, and time slot are required.' },
        { status: 400 }
      );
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
    const schedule = parseDoctorSchedule(doctor.timeSlots, doctor.availableDays);
    if (!schedule[appointmentDay].includes(String(timeSlot).trim())) {
      return NextResponse.json(
        { error: `That time is not available on ${appointmentDay}. Please choose an available slot.` },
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
        timeSlot,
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
        doctorId,
        appointmentDate,
        timeSlot,
        status: 'CONFIRMED',
        consultationType,
        consultationFee: doctor.consultationFee,
        isPaid: true,
        problemDescription: problemDescription || 'Online Medical Consultation',
        meetingRoomId,
      },
      include: {
        doctor: {
          include: {
            user: { select: { name: true } },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      appointment,
      message: 'Appointment booked successfully!',
    });
  } catch (error: any) {
    console.error('Book appointment error:', error);
    if (error.code === 'P2002') {
      // Unique constraint violation on [doctorId, appointmentDate, timeSlot]
      return NextResponse.json(
        { error: 'Slot conflict: This slot was just reserved by another patient.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message || 'Failed to book appointment' }, { status: 500 });
  }
}
