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

    if (!patientId || !diagnosis || !medicines) {
      return NextResponse.json(
        { error: 'Patient ID, diagnosis, and medicines list are required' },
        { status: 400 }
      );
    }

    const prescription = await prisma.prescription.create({
      data: {
        patientId,
        doctorId: user.doctorProfile.id,
        appointmentId: appointmentId || null,
        diagnosis,
        medicines: typeof medicines === 'string' ? medicines : JSON.stringify(medicines),
        investigations: investigations || null,
        advice: advice || null,
        nextVisitDays: nextVisitDays ? parseInt(nextVisitDays, 10) : null,
      },
      include: {
        doctor: {
          include: {
            user: { select: { name: true } },
          },
        },
      },
    });

    // Also automatically create an entry in the Patient's Medical Vault (FR-10: "save it to the patient's medical vault")
    await prisma.medicalDocument.create({
      data: {
        userId: patientId,
        title: `E-Prescription: ${diagnosis}`,
        category: 'PRESCRIPTION',
        fileUrl: `/api/prescriptions/${prescription.id}/pdf`,
        fileType: 'application/pdf',
        fileSize: 245760, // approx 240KB
        doctorName: user.name,
        hospital: user.doctorProfile.hospital,
        documentDate: new Date(),
        notes: `Issued by ${user.name} (${user.doctorProfile.degrees}). Diagnosis: ${diagnosis}`,
      },
    });

    // Mark appointment as COMPLETED if attached
    if (appointmentId) {
      await prisma.appointment.update({
        where: { id: appointmentId },
        data: { status: 'COMPLETED' },
      });
    }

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
