import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const appointmentId = searchParams.get('appointmentId');

    let whereClause: any = {};
    if (appointmentId) {
      whereClause.appointmentId = appointmentId;
    } else if (user.role === 'DOCTOR' && user.doctorProfile) {
      whereClause.doctorId = user.doctorProfile.id;
    } else {
      whereClause.patientId = user.id;
    }

    const prescriptions = await prisma.prescription.findMany({
      where: whereClause,
      include: {
        doctor: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
          },
        },
        patient: {
          select: { id: true, name: true, email: true, phone: true },
        },
        appointment: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ prescriptions });
  } catch (error: any) {
    console.error('Fetch prescriptions error:', error);
    return NextResponse.json({ error: 'Failed to retrieve prescriptions' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json(
        { error: 'Unauthorized: Only verified doctors can issue e-prescriptions' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      patientId,
      appointmentId,
      diagnosis,
      medicines,
      investigations,
      advice,
      nextVisitDays,
    } = body;

    if (!patientId || !diagnosis?.trim() || !Array.isArray(medicines) || medicines.length === 0) {
      return NextResponse.json(
        { error: 'Patient ID, diagnosis, and medicines list are required' },
        { status: 400 }
      );
    }

    const patient = await prisma.user.findUnique({ where: { id: patientId }, select: { id: true, role: true } });
    if (!patient || patient.role !== 'PATIENT') {
      return NextResponse.json({ error: 'The selected patient could not be found.' }, { status: 404 });
    }

    if (appointmentId) {
      const appointment = await prisma.appointment.findFirst({
        where: { id: appointmentId, doctorId: user.doctorProfile.id, patientId },
        include: { prescription: { select: { id: true } } },
      });
      if (!appointment) return NextResponse.json({ error: 'This appointment does not belong to the selected patient and doctor.' }, { status: 400 });
      if (appointment.prescription) return NextResponse.json({ error: 'A prescription already exists for this appointment.' }, { status: 409 });
    }

    const prescription = await prisma.$transaction(async (tx) => {
      const created = await tx.prescription.create({
        data: {
          patientId,
          doctorId: user.doctorProfile!.id,
          appointmentId: appointmentId || null,
          diagnosis: diagnosis.trim(),
          medicines: JSON.stringify(medicines),
          investigations: investigations || null,
          advice: advice || null,
          nextVisitDays: nextVisitDays ? parseInt(nextVisitDays, 10) : null,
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
  } catch (error: any) {
    console.error('Create prescription error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create prescription' }, { status: 500 });
  }
}
