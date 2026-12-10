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
    const type = searchParams.get('type'); // Optional filter: BP, GLUCOSE, WEIGHT, HEART_RATE
    const rawFamilyMemberId = searchParams.get('familyMemberId');

    const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }

    const whereClause: any = {
      userId: user.id,
      familyMemberId: resolved.familyMemberId,
    };
    if (type) {
      whereClause.type = type.toUpperCase();
    }

    const vitals = await prisma.vitalRecord.findMany({
      where: whereClause,
      orderBy: { recordedAt: 'asc' }, // Chronological for trend charts
    });

    return NextResponse.json({ vitals });
  } catch (error: any) {
    console.error('Fetch vitals error:', error);
    return NextResponse.json({ error: 'Failed to retrieve vitals' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { type, systolic, diastolic, value, unit, notes, recordedAt, familyMemberId: rawFamilyMemberId } = body;

    const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }

    if (!type) {
      return NextResponse.json({ error: 'Vital type is required' }, { status: 400 });
    }

    const upperType = type.toUpperCase();

    // Validation per FR-03: Reject missing or invalid numeric values
    let calculatedValue = value !== undefined ? parseFloat(value) : NaN;
    let numSystolic: number | null = null;
    let numDiastolic: number | null = null;
    let calculatedStatus = 'Normal';

    if (upperType === 'BP') {
      numSystolic = parseFloat(systolic);
      numDiastolic = parseFloat(diastolic);
      if (isNaN(numSystolic) || isNaN(numDiastolic) || numSystolic <= 0 || numDiastolic <= 0) {
        return NextResponse.json(
          { error: 'Blood Pressure requires valid positive systolic and diastolic values' },
          { status: 400 }
        );
      }
      calculatedValue = numSystolic; // Primary metric is systolic
      if (numSystolic >= 140 || numDiastolic >= 90) calculatedStatus = 'High';
      else if (numSystolic >= 130 || numDiastolic >= 85) calculatedStatus = 'Elevated';
      else calculatedStatus = 'Optimal';
    } else {
      if (isNaN(calculatedValue) || calculatedValue <= 0) {
        return NextResponse.json(
          { error: `Valid positive numeric value required for ${type}` },
          { status: 400 }
        );
      }

      if (upperType === 'GLUCOSE') {
        if (calculatedValue > 140) calculatedStatus = 'High';
        else if (calculatedValue >= 100) calculatedStatus = 'Pre-diabetic';
        else calculatedStatus = 'Optimal';
      } else if (upperType === 'HEART_RATE') {
        if (calculatedValue > 100) calculatedStatus = 'High';
        else if (calculatedValue < 60) calculatedStatus = 'Low';
        else calculatedStatus = 'Optimal';
      }
    }

    const record = await prisma.vitalRecord.create({
      data: {
        userId: user.id,
        familyMemberId: resolved.familyMemberId,
        type: upperType,
        systolic: numSystolic,
        diastolic: numDiastolic,
        value: calculatedValue,
        unit: unit || (upperType === 'BP' ? 'mmHg' : upperType === 'GLUCOSE' ? 'mg/dL' : upperType === 'WEIGHT' ? 'kg' : 'bpm'),
        status: calculatedStatus,
        notes: notes || null,
        recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
      },
    });

    return NextResponse.json({ success: true, vital: record });
  } catch (error: any) {
    console.error('Save vital error:', error);
    return NextResponse.json({ error: error.message || 'Failed to save vital' }, { status: 500 });
  }
}
