import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only doctors can load prescription context.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const appointmentId = searchParams.get('appointmentId');
    const requestedPatientId = searchParams.get('patientId');
    let appointment = null;

    if (appointmentId) {
      appointment = await prisma.appointment.findFirst({
        where: { id: appointmentId, doctorId: user.doctorProfile.id },
        include: {
          doctor: { include: { user: { select: { id: true, name: true, email: true } } } },
          familyMember: {
            select: {
              id: true,
              name: true,
              relationship: true,
              age: true,
              gender: true,
              bloodGroup: true,
              allergies: true,
              chronicConditions: true,
              emergencyNotes: true,
            },
          },
          prescription: { select: { diagnosis: true } },
        },
      });
      if (!appointment) return NextResponse.json({ error: 'Appointment not found for this doctor.' }, { status: 404 });
      if (requestedPatientId && requestedPatientId !== appointment.patientId) {
        return NextResponse.json({ error: 'The patient does not match this appointment.' }, { status: 400 });
      }
    }

    const patientId = appointment?.patientId || requestedPatientId;
    if (!patientId) return NextResponse.json({ error: 'Provide an appointment or patient ID.' }, { status: 400 });

    if (!appointment) {
      appointment = await prisma.appointment.findFirst({
        where: { doctorId: user.doctorProfile.id, patientId },
        orderBy: { appointmentDate: 'desc' },
        include: {
          doctor: { include: { user: { select: { id: true, name: true, email: true } } } },
          familyMember: {
            select: {
              id: true,
              name: true,
              relationship: true,
              age: true,
              gender: true,
              bloodGroup: true,
              allergies: true,
              chronicConditions: true,
              emergencyNotes: true,
            },
          },
          prescription: { select: { diagnosis: true } },
        },
      });
      if (!appointment) return NextResponse.json({ error: 'No appointment found for this patient and doctor.' }, { status: 404 });
    }

    const patient = await prisma.user.findUnique({
      where: { id: patientId },
      select: {
        id: true,
        name: true,
        email: true,
        medicalIdCard: {
          select: { dateOfBirth: true, gender: true, allergies: true, chronicConditions: true, currentMedications: true, emergencyNotes: true, bloodGroup: true },
        },
        vitals: { orderBy: { recordedAt: 'desc' }, take: 5, select: { type: true, value: true, unit: true, recordedAt: true, notes: true } },
        medications: { where: { isActive: true }, select: { medicineName: true, dosage: true, timing: true } },
        triageRecords: { orderBy: { createdAt: 'desc' }, take: 5, select: { chiefComplaint: true, severity: true, createdAt: true } },
        prescriptionsReceived: { orderBy: { createdAt: 'desc' }, take: 5, select: { diagnosis: true, medicines: true, createdAt: true } },
      },
    });

    if (!patient) return NextResponse.json({ error: 'Patient not found.' }, { status: 404 });
    return NextResponse.json({ patient, appointment, doctor: appointment.doctor });
  } catch (error) {
    console.error('Load prescription context error:', error);
    return NextResponse.json({ error: 'Failed to load patient and appointment details.' }, { status: 500 });
  }
}
