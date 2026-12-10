import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { resolveOwnedFamilyMemberId } from '@/lib/family-server';

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rawFamilyMemberId = searchParams.get('familyMemberId');

    const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }

    const medications = await prisma.medicationSchedule.findMany({
      where: {
        userId: user.id,
        familyMemberId: resolved.familyMemberId,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ medications });
  } catch (error: any) {
    console.error('Fetch medications error:', error);
    return NextResponse.json({ error: 'Failed to retrieve routine schedules' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    // 1-Click Import from Prescription
    if (body.prescriptionId) {
      const rx = await prisma.prescription.findFirst({
        where: { id: body.prescriptionId, patientId: user.id },
      });
      if (!rx) {
        return NextResponse.json({ error: 'Prescription not found' }, { status: 404 });
      }

      const resolvedRxMember = await resolveOwnedFamilyMemberId(
        user.id,
        rx.familyMemberId ?? body.familyMemberId
      );
      if (!resolvedRxMember.ok) {
        return NextResponse.json({ error: resolvedRxMember.error }, { status: resolvedRxMember.status });
      }

      let medsList: any[] = [];
      try {
        medsList = typeof rx.medicines === 'string' ? JSON.parse(rx.medicines) : rx.medicines;
      } catch (e) {
        medsList = [];
      }

      const created: any[] = [];
      for (let i = 0; i < medsList.length; i++) {
        const m = medsList[i];
        const medName = m.name || 'Prescribed Medicine';
        const medDosage = m.dosage || '1 tablet';
        const rawFreq = m.frequency || '1+0+1';
        const rawDuration = m.duration || '7 days';
        const parsedDays = parseInt(rawDuration.replace(/\D/g, ''), 10) || 7;
        const withFood = !((m.timing || '').toLowerCase().includes('before'));

        const parts = rawFreq.split('+').map((s: string) => s.trim());
        const slots: { timing: string; timeString: string; color: string }[] = [];

        if (parts.length === 3) {
          if (parts[0] !== '0') slots.push({ timing: 'MORNING', timeString: '08:00 AM', color: 'emerald' });
          if (parts[1] !== '0') slots.push({ timing: 'NOON', timeString: '01:30 PM', color: 'amber' });
          if (parts[2] !== '0') slots.push({ timing: 'NIGHT', timeString: '09:00 PM', color: 'indigo' });
        } else {
          slots.push({ timing: 'MORNING', timeString: '08:00 AM', color: 'cyan' });
        }

        for (const slot of slots) {
          const rec = await prisma.medicationSchedule.create({
            data: {
              userId: user.id,
              familyMemberId: resolvedRxMember.familyMemberId,
              medicineName: medName,
              dosage: medDosage,
              color: slot.color,
              timing: slot.timing,
              timeString: slot.timeString,
              withFood,
              daysRemaining: parsedDays,
            },
          });
          created.push(rec);
        }
      }

      return NextResponse.json({ success: true, count: created.length, medications: created });
    }

    const {
      medicineName,
      dosage,
      color = 'emerald',
      timing = 'MORNING',
      timeString,
      withFood = true,
      daysRemaining = 7,
      familyMemberId: rawFamilyMemberId,
    } = body;

    const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }

    if (!medicineName || !dosage) {
      return NextResponse.json(
        { error: 'Medicine name and dosage are required' },
        { status: 400 }
      );
    }

    const record = await prisma.medicationSchedule.create({
      data: {
        userId: user.id,
        familyMemberId: resolved.familyMemberId,
        medicineName,
        dosage,
        color,
        timing: timing.toUpperCase(),
        timeString: timeString || '08:00 AM',
        withFood: Boolean(withFood),
        daysRemaining: parseInt(daysRemaining, 10) || 7,
      },
    });

    return NextResponse.json({ success: true, medication: record });
  } catch (error: any) {
    console.error('Create medication schedule error:', error);
    return NextResponse.json({ error: error.message || 'Failed to add medication' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, action } = body;

    if (!id) {
      return NextResponse.json({ error: 'Medication ID is required' }, { status: 400 });
    }

    if (action === 'TAKEN') {
      const med = await prisma.medicationSchedule.findFirst({
        where: { id, userId: user.id },
      });
      if (!med) {
        return NextResponse.json({ error: 'Medication not found' }, { status: 404 });
      }

      const updated = await prisma.medicationSchedule.update({
        where: { id },
        data: {
          lastTaken: new Date(),
          daysRemaining: Math.max(0, med.daysRemaining - (med.daysRemaining > 0 ? 1 : 0)),
        },
      });

      return NextResponse.json({ success: true, medication: updated });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('Update medication error:', error);
    return NextResponse.json({ error: 'Failed to update schedule' }, { status: 500 });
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
      return NextResponse.json({ error: 'Medication ID is required' }, { status: 400 });
    }

    await prisma.medicationSchedule.deleteMany({
      where: { id, userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete medication error:', error);
    return NextResponse.json({ error: 'Failed to delete medication' }, { status: 500 });
  }
}
