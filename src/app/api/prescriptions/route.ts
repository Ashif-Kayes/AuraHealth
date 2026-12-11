import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { resolveOwnedFamilyMemberId } from '@/lib/family-server';

type PrescriptionMedicineInput = {
  name: string;
  dosage: string;
  frequency: string;
  timing: string;
  duration: string;
  notes: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseMedicines(value: unknown): PrescriptionMedicineInput[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 50) return null;
  const fields: (keyof PrescriptionMedicineInput)[] = ['name', 'dosage', 'frequency', 'timing', 'duration', 'notes'];
  const maximumLengths: Record<keyof PrescriptionMedicineInput, number> = {
    name: 200, dosage: 120, frequency: 120, timing: 120, duration: 120, notes: 1000,
  };
  const parsed: PrescriptionMedicineInput[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) return null;
    const medicine = {} as PrescriptionMedicineInput;
    for (const field of fields) {
      const raw = entry[field];
      if (raw !== undefined && typeof raw !== 'string') return null;
      medicine[field] = typeof raw === 'string' ? raw.trim() : '';
      if (medicine[field].length > maximumLengths[field]) return null;
    }
    if (!medicine.name || !medicine.dosage || !medicine.duration) return null;
    parsed.push(medicine);
  }
  return parsed;
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const appointmentId = searchParams.get('appointmentId');
    const rawFamilyMemberId = searchParams.get('familyMemberId');

    let patientFamilyFilter: { familyMemberId?: string | null } = {};
    if (user.role === 'PATIENT' && rawFamilyMemberId !== null) {
      const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.error }, { status: resolved.status });
      }
      patientFamilyFilter = { familyMemberId: resolved.familyMemberId };
    }

    const whereClause: Prisma.PrescriptionWhereInput = appointmentId
      ? {
          appointmentId,
          ...(user.role === 'DOCTOR' && user.doctorProfile
            ? { doctorId: user.doctorProfile.id }
            : { patientId: user.id }),
        }
      : user.role === 'DOCTOR' && user.doctorProfile
        ? { doctorId: user.doctorProfile.id }
        : { patientId: user.id, ...patientFamilyFilter };

    const prescriptions = await prisma.prescription.findMany({
      where: whereClause,
      include: {
        doctor: {
          include: {
            user: { select: { id: true, name: true } },
          },
        },
        patient: {
          select: { id: true, name: true, email: true, phone: true },
        },
        familyMember: {
          select: { id: true, name: true, relationship: true, age: true, bloodGroup: true },
        },
        appointment: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const doctorUserIds = Array.from(
      new Set(prescriptions.map((rx) => rx.doctor?.userId).filter((id): id is string => Boolean(id)))
    );
    const signatures = doctorUserIds.length
      ? await prisma.medicalDocument.findMany({
          where: { userId: { in: doctorUserIds }, category: 'DOCTOR_SIGNATURE' },
          orderBy: { createdAt: 'desc' },
          select: { userId: true, fileUrl: true },
        })
      : [];
    const signatureMap = new Map<string, string>();
    for (const sig of signatures) {
      if (!signatureMap.has(sig.userId)) {
        signatureMap.set(sig.userId, sig.fileUrl);
      }
    }

    return NextResponse.json({
      prescriptions: prescriptions.map((rx) => ({
        ...rx,
        doctorSignatureUrl: rx.doctor?.userId ? signatureMap.get(rx.doctor.userId) ?? null : null,
      })),
    });
  } catch (error: unknown) {
    console.error('Fetch prescriptions error:', error);
    return NextResponse.json({ error: 'Failed to retrieve prescriptions' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json(
        { error: 'Unauthorized: Only verified doctors can issue e-prescriptions' },
        { status: 403 }
      );
    }

    const rawBody: unknown = await req.json();
    if (!isRecord(rawBody)) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    const patientId = rawBody.patientId;
    const appointmentId = rawBody.appointmentId;
    const diagnosis = rawBody.diagnosis;
    const medicines = parseMedicines(rawBody.medicines);
    const investigations = rawBody.investigations;
    const advice = rawBody.advice;
    const nextVisitDays = rawBody.nextVisitDays;

    if (typeof patientId !== 'string' || !patientId || typeof diagnosis !== 'string' || !diagnosis.trim() || diagnosis.length > 2000 || !medicines) {
      return NextResponse.json(
        { error: 'Enter a patient, diagnosis, and at least one complete medicine (name, dosage, and duration).' },
        { status: 400 }
      );
    }
    if (appointmentId !== undefined && appointmentId !== null && (typeof appointmentId !== 'string' || !appointmentId)) {
      return NextResponse.json({ error: 'Invalid appointment ID.' }, { status: 400 });
    }
    if (investigations !== undefined && investigations !== null && (typeof investigations !== 'string' || investigations.length > 5000)) {
      return NextResponse.json({ error: 'Investigations must be text under 5,000 characters.' }, { status: 400 });
    }
    if (advice !== undefined && advice !== null && (typeof advice !== 'string' || advice.length > 5000)) {
      return NextResponse.json({ error: 'Advice must be text under 5,000 characters.' }, { status: 400 });
    }
    if (nextVisitDays !== undefined && nextVisitDays !== null && (!Number.isInteger(nextVisitDays) || Number(nextVisitDays) < 1 || Number(nextVisitDays) > 3650)) {
      return NextResponse.json({ error: 'Follow-up days must be a whole number between 1 and 3,650.' }, { status: 400 });
    }

    const patient = await prisma.user.findUnique({ where: { id: patientId }, select: { id: true, role: true } });
    if (!patient || patient.role !== 'PATIENT') {
      return NextResponse.json({ error: 'The selected patient could not be found.' }, { status: 404 });
    }

    let linkedFamilyMemberId: string | null = null;
    if (appointmentId) {
      const appointment = await prisma.appointment.findFirst({
        where: { id: appointmentId, doctorId: user.doctorProfile.id, patientId },
        include: { prescription: { select: { id: true } } },
      });
      if (!appointment) return NextResponse.json({ error: 'This appointment does not belong to the selected patient and doctor.' }, { status: 400 });
      if (appointment.prescription) return NextResponse.json({ error: 'A prescription already exists for this appointment.' }, { status: 409 });
      linkedFamilyMemberId = appointment.familyMemberId;
    } else {
      const doctorPatientAppointment = await prisma.appointment.findFirst({
        where: { doctorId: user.doctorProfile.id, patientId },
        select: { id: true, familyMemberId: true },
      });
      if (!doctorPatientAppointment) return NextResponse.json({ error: 'You can only prescribe for a patient you have an appointment with.' }, { status: 400 });
      linkedFamilyMemberId = doctorPatientAppointment.familyMemberId;
    }

    const prescription = await prisma.$transaction(async (tx) => {
      const created = await tx.prescription.create({
        data: {
          patientId,
          familyMemberId: linkedFamilyMemberId,
          doctorId: user.doctorProfile!.id,
          appointmentId: appointmentId || null,
          diagnosis: diagnosis.trim(),
          medicines: JSON.stringify(medicines),
          investigations: investigations || null,
          advice: advice || null,
          nextVisitDays: typeof nextVisitDays === 'number' ? nextVisitDays : null,
        },
        include: {
          doctor: { include: { user: { select: { name: true } } } },
        },
      });

      await tx.medicalDocument.create({
        data: {
          userId: patientId,
          title: `E-Prescription: ${diagnosis.trim()}`,
          category: 'PRESCRIPTION',
          fileUrl: `/api/prescriptions/${created.id}/pdf`,
          fileType: 'application/pdf',
          fileSize: 245760,
          doctorName: user.name,
          hospital: user.doctorProfile!.hospital,
          documentDate: new Date(),
          notes: `Issued by ${user.name} (${user.doctorProfile!.degrees}). Diagnosis: ${diagnosis.trim()}`,
        },
      });

      if (appointmentId) {
        await tx.appointment.update({ where: { id: appointmentId }, data: { status: 'COMPLETED' } });
      }
      return created;
    });

    return NextResponse.json({
      success: true,
      prescription,
      message: 'Prescription generated and securely saved to patient medical vault.',
    });
  } catch (error: unknown) {
    console.error('Create prescription error:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ error: 'A prescription already exists for this appointment.' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create prescription' }, { status: 500 });
  }
}
