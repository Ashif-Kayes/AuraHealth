import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const query = searchParams.get('query');
    const popularOnly = searchParams.get('popular') === 'true';

    const where: any = {};

    if (category && category !== 'ALL') {
      where.category = category;
    }

    if (popularOnly) {
      where.popular = true;
    }

    if (query) {
      where.OR = [
        { name: { contains: query } },
        { code: { contains: query } },
        { description: { contains: query } },
        { descriptionBn: { contains: query } },
        { categoryBn: { contains: query } },
      ];
    }

    const tests = await prisma.labTestCatalog.findMany({
      where,
      orderBy: [
        { popular: 'desc' },
        { name: 'asc' },
      ],
    });

    return NextResponse.json({ success: true, tests });
  } catch (err: any) {
    console.error('Error fetching lab tests:', err);
    return NextResponse.json({ error: 'Failed to fetch diagnostic tests' }, { status: 500 });
  }
}
