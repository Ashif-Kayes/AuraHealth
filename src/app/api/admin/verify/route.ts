import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user || user.role !== 'ADMIN' || user.email.toLowerCase().trim() !== 'ashifsarkar28@gmail.com') {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 403 });
    }

    const body = await req.json();
    const { doctorProfileId, status, notes } = body;

    if (!doctorProfileId || !['VERIFIED', 'REJECTED', 'PENDING'].includes(status)) {
      return NextResponse.json(
        { error: 'Valid doctorProfileId and status (VERIFIED or REJECTED) required' },
        { status: 400 }
      );
    }

    const doctorProfile = await prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      include: { user: true },
    });

    if (!doctorProfile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    const updated = await prisma.doctorProfile.update({
      where: { id: doctorProfileId },
      data: {
        verificationStatus: status,
        verificationNotes: notes || null,
      },
      include: { user: true },
    });

    // NFR-15: Non-sensitive operational logging of verification actions
    await prisma.auditLog.create({
      data: {
        action: `DOCTOR_VERIFICATION_${status}`,
        actorRole: 'ADMIN',
        details: `Admin ${user.name} set verification status to ${status} for Doctor ${doctorProfile.user.name} (BMDC: ${doctorProfile.bmdcRegNum}). Notes: ${notes || 'None'}`,
      },
    });

    return NextResponse.json({
      success: true,
      doctor: updated,
      message: `Doctor status successfully updated to ${status}.`,
    });
  } catch (error: any) {
    console.error('Verify doctor error:', error);
    return NextResponse.json({ error: error.message || 'Verification update failed' }, { status: 500 });
  }
}
