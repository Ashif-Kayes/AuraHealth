import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const bloodGroup = searchParams.get('bloodGroup');
    const district = searchParams.get('district');

    let whereClause: any = { status: 'URGENT' };

    if (bloodGroup && bloodGroup !== 'ALL') {
      whereClause.bloodGroup = bloodGroup;
    }

    if (district && district !== 'ALL') {
      whereClause.district = district;
    }

    const requests = await prisma.bloodRequest.findMany({
      where: whereClause,
      include: {
        user: { select: { name: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return NextResponse.json({ requests });
  } catch (error: any) {
    console.error('Fetch blood requests error:', error);
    return NextResponse.json({ error: 'Failed to retrieve blood requests' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      patientName,
      bloodGroup,
      hospitalName,
      district,
      bagsNeeded = 1,
      contactNumber,
      urgencyReason = 'Medical Emergency / Surgery',
      neededDate = 'Today (আজকেই জরুরি)',
    } = body;

    if (!patientName || !bloodGroup || !hospitalName || !district || !contactNumber) {
      return NextResponse.json(
        { error: 'Patient name, blood group, hospital, district, and contact number are required' },
        { status: 400 }
      );
    }

    const request = await prisma.bloodRequest.create({
      data: {
        userId: user.id,
        patientName,
        bloodGroup,
        hospitalName,
        district,
        bagsNeeded: parseInt(bagsNeeded, 10) || 1,
        contactNumber,
        urgencyReason,
        neededDate,
        status: 'URGENT',
      },
    });

    return NextResponse.json({ success: true, request });
  } catch (error: any) {
    console.error('Create blood request error:', error);
    return NextResponse.json({ error: 'Failed to post blood request' }, { status: 500 });
  }
}
