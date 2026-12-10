import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { computeDailyMedicationAdherence } from '@/lib/family-server';

const ALLOWED_COLORS = new Set(['teal', 'emerald', 'cyan', 'amber', 'rose', 'indigo']);

function buildProfileSummary(
  vitals: { type: string; systolic: number | null; diastolic: number | null; value: number; unit: string }[],
  medications: {
    id: string;
    medicineName: string;
    dosage: string;
    timing: string;
    timeString: string;
    isActive: boolean;
    lastTaken: Date | null;
  }[],
  documentsCount: number,
  appointmentsCount: number,
  prescriptionsCount: number
) {
  const adherence = computeDailyMedicationAdherence(medications);

  const latestBpRecord = vitals.find((v) => v.type === 'BP');
  const latestGlucoseRecord = vitals.find((v) => v.type === 'GLUCOSE');

  const latestBp = latestBpRecord
    ? `${Math.round(latestBpRecord.systolic ?? latestBpRecord.value)}/${Math.round(latestBpRecord.diastolic ?? 80)} mmHg`
    : null;
  const latestGlucose = latestGlucoseRecord
    ? `${latestGlucoseRecord.value} ${latestGlucoseRecord.unit}`
    : null;

  return {
    ...adherence,
    vitalsCount: vitals.length,
    latestBp,
    latestGlucose,
    documentsCount,
    appointmentsCount,
    prescriptionsCount,
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [members, vitals, medications, documents, appointments, prescriptions] = await Promise.all([
      prisma.familyMember.findMany({
        where: { guardianUserId: user.id },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.vitalRecord.findMany({
        where: { userId: user.id },
        orderBy: { recordedAt: 'desc' },
        select: { familyMemberId: true, type: true, systolic: true, diastolic: true, value: true, unit: true },
      }),
      prisma.medicationSchedule.findMany({
        where: { userId: user.id, isActive: true },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          familyMemberId: true,
          medicineName: true,
          dosage: true,
          timing: true,
          timeString: true,
          isActive: true,
          lastTaken: true,
        },
      }),
      prisma.medicalDocument.findMany({
        where: { userId: user.id },
        select: { familyMemberId: true },
      }),
      prisma.appointment.findMany({
        where: { patientId: user.id },
        select: { familyMemberId: true, status: true },
      }),
      prisma.prescription.findMany({
        where: { patientId: user.id },
        select: { familyMemberId: true },
      }),
    ]);

    const enrichedMembers = members.map((member) => {
      const mVitals = vitals.filter((v) => v.familyMemberId === member.id);
      const mMeds = medications.filter((m) => m.familyMemberId === member.id);
      const mDocs = documents.filter((d) => d.familyMemberId === member.id).length;
      const mApts = appointments.filter((a) => a.familyMemberId === member.id && a.status !== 'CANCELLED').length;
      const mRx = prescriptions.filter((p) => p.familyMemberId === member.id).length;

      return {
        ...member,
        stats: buildProfileSummary(mVitals, mMeds, mDocs, mApts, mRx),
      };
    });

    const selfStats = buildProfileSummary(
      vitals.filter((v) => v.familyMemberId === null),
      medications.filter((m) => m.familyMemberId === null),
      documents.filter((d) => d.familyMemberId === null).length,
      appointments.filter((a) => a.familyMemberId === null && a.status !== 'CANCELLED').length,
      prescriptions.filter((p) => p.familyMemberId === null).length
    );

    return NextResponse.json({
      members: enrichedMembers,
      selfStats,
    });
  } catch (error) {
    console.error('Fetch family members error:', error);
    return NextResponse.json({ error: 'Failed to load family care profiles' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const relationship = typeof body.relationship === 'string' ? body.relationship.trim() : '';

    if (!name || !relationship) {
      return NextResponse.json(
        { error: 'পরিবারের সদস্যের নাম এবং সম্পর্ক আবশ্যক (Name and relationship are required).' },
        { status: 400 }
      );
    }

    const parsedAge =
      body.age !== undefined && body.age !== null && body.age !== ''
        ? parseInt(String(body.age), 10)
        : null;

    if (parsedAge !== null && (isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130)) {
      return NextResponse.json({ error: 'সঠিক বয়স লিখুন (০ থেকে ১৩০ এর মধ্যে)।' }, { status: 400 });
    }

    const avatarColor = ALLOWED_COLORS.has(body.avatarColor) ? body.avatarColor : 'teal';

    const member = await prisma.familyMember.create({
      data: {
        guardianUserId: user.id,
        name: name.slice(0, 100),
        relationship: relationship.slice(0, 50),
        age: parsedAge,
        gender: typeof body.gender === 'string' && body.gender.trim() ? body.gender.trim() : null,
        bloodGroup: typeof body.bloodGroup === 'string' && body.bloodGroup.trim() ? body.bloodGroup.trim() : null,
        phone: typeof body.phone === 'string' && body.phone.trim() ? body.phone.trim().slice(0, 30) : null,
        allergies: typeof body.allergies === 'string' && body.allergies.trim() ? body.allergies.trim().slice(0, 500) : null,
        chronicConditions:
          typeof body.chronicConditions === 'string' && body.chronicConditions.trim()
            ? body.chronicConditions.trim().slice(0, 500)
            : null,
        emergencyNotes:
          typeof body.emergencyNotes === 'string' && body.emergencyNotes.trim()
            ? body.emergencyNotes.trim().slice(0, 1000)
            : null,
        avatarColor,
      },
    });

    return NextResponse.json({ success: true, member });
  } catch (error) {
    console.error('Create family member error:', error);
    return NextResponse.json({ error: 'Failed to create family member profile' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) {
      return NextResponse.json({ error: 'Family member ID is required' }, { status: 400 });
    }

    const existing = await prisma.familyMember.findFirst({
      where: { id, guardianUserId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Family member profile not found' }, { status: 404 });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : existing.name;
    const relationship = typeof body.relationship === 'string' ? body.relationship.trim() : existing.relationship;

    if (!name || !relationship) {
      return NextResponse.json({ error: 'Name and relationship cannot be empty' }, { status: 400 });
    }

    const parsedAge =
      body.age !== undefined
        ? body.age === null || body.age === ''
          ? null
          : parseInt(String(body.age), 10)
        : existing.age;

    if (parsedAge !== null && (isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130)) {
      return NextResponse.json({ error: 'Invalid age provided' }, { status: 400 });
    }

    const updated = await prisma.familyMember.update({
      where: { id },
      data: {
        name: name.slice(0, 100),
        relationship: relationship.slice(0, 50),
        age: parsedAge,
        gender: typeof body.gender === 'string' ? body.gender.trim() || null : existing.gender,
        bloodGroup: typeof body.bloodGroup === 'string' ? body.bloodGroup.trim() || null : existing.bloodGroup,
        phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) || null : existing.phone,
        allergies: typeof body.allergies === 'string' ? body.allergies.trim().slice(0, 500) || null : existing.allergies,
        chronicConditions:
          typeof body.chronicConditions === 'string'
            ? body.chronicConditions.trim().slice(0, 500) || null
            : existing.chronicConditions,
        emergencyNotes:
          typeof body.emergencyNotes === 'string'
            ? body.emergencyNotes.trim().slice(0, 1000) || null
            : existing.emergencyNotes,
        avatarColor: ALLOWED_COLORS.has(body.avatarColor) ? body.avatarColor : existing.avatarColor,
      },
    });

    return NextResponse.json({ success: true, member: updated });
  } catch (error) {
    console.error('Update family member error:', error);
    return NextResponse.json({ error: 'Failed to update family member profile' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Family member ID is required' }, { status: 400 });
    }

    const result = await prisma.familyMember.deleteMany({
      where: { id, guardianUserId: user.id },
    });

    if (result.count === 0) {
      return NextResponse.json({ error: 'Family member profile not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete family member error:', error);
    return NextResponse.json({ error: 'Failed to delete family member profile' }, { status: 500 });
  }
}
