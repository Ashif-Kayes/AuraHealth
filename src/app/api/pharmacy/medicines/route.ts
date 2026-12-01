export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const query = searchParams.get('query');
    const generic = searchParams.get('generic');
    const popularOnly = searchParams.get('popular') === 'true';

    const where: any = {};

    if (category && category !== 'ALL') {
      where.category = category;
    }

    if (popularOnly) {
      where.isPopular = true;
    }

    if (generic) {
      where.genericName = { contains: generic, mode: 'insensitive' };
    }

    if (query) {
      where.OR = [
        { brandName: { contains: query, mode: 'insensitive' } },
        { genericName: { contains: query, mode: 'insensitive' } },
        { manufacturer: { contains: query, mode: 'insensitive' } },
        { indicationBn: { contains: query, mode: 'insensitive' } },
        { category: { contains: query, mode: 'insensitive' } },
      ];
    }

    const medicines = await prisma.medicineCatalog.findMany({
      where,
      orderBy: [
        { isPopular: 'desc' },
        { brandName: 'asc' },
      ],
    });

    return NextResponse.json({ success: true, medicines });
  } catch (err: any) {
    console.error('Error fetching medicines:', err);
    return NextResponse.json({ error: 'Failed to fetch medicines' }, { status: 500 });
  }
}
