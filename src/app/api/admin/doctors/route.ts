import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'ADMIN' || user.email.toLowerCase().trim() !== 'ashifsarkar28@gmail.com') {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const doctors = await prisma.doctorProfile.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ doctors });
  } catch (error: any) {
    console.error('Admin fetch doctors error:', error);
    return NextResponse.json({ error: 'Failed to retrieve doctors for admin' }, { status: 500 });
  }
}
