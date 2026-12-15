export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const bloodGroup = searchParams.get('bloodGroup');
    const district = searchParams.get('district');
    const query = searchParams.get('query');

    const conditions: any[] = [];

    if (bloodGroup && bloodGroup !== 'ALL') {
      conditions.push({
        OR: [
          { bloodGroup: bloodGroup },
          { bloodGroup: { contains: 'ALL', mode: 'insensitive' } },
        ],
      });
    }

    if (district && district !== 'ALL') {
      conditions.push({ district: { contains: district, mode: 'insensitive' } });
    }

    if (query) {
      conditions.push({
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { area: { contains: query, mode: 'insensitive' } },
          { district: { contains: query, mode: 'insensitive' } },
        ],
      });
    }

    const whereClause = conditions.length > 0 ? { AND: conditions } : {};

    const donors = await prisma.bloodDonor.findMany({
      where: whereClause,
      orderBy: [{ totalDonations: 'desc' }, { isAvailable: 'desc' }],
    });

    return NextResponse.json({ donors });
  } catch (error: any) {
    console.error('Fetch blood donors error:', error);
    return NextResponse.json({ error: 'Failed to retrieve blood donors' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, bloodGroup, district, area, phone } = body;

    if (!name || !bloodGroup || !district || !phone) {
      return NextResponse.json(
        { error: 'Name, blood group, district, and phone number are required' },
        { status: 400 }
      );
    }

    const donor = await prisma.bloodDonor.create({
      data: {
        name,
        bloodGroup,
        district,
        area: area || district,
        phone,
        isAvailable: true,
        totalDonations: 1,
        lastDonation: new Date(),
      },
    });

    return NextResponse.json({ success: true, donor });
  } catch (error: any) {
    console.error('Register blood donor error:', error);
    return NextResponse.json({ error: 'Failed to register blood donor' }, { status: 500 });
  }
}
