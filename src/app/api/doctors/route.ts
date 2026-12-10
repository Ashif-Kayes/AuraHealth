export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isDoctorOnLeave } from '@/lib/doctor-schedule';
import { isHeicImageDataUrl, normalizeBrowserImageDataUrl } from '@/lib/image-normalize';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const department = searchParams.get('department');
    const query = searchParams.get('query');
    const maxFee = searchParams.get('maxFee');
    const minRating = searchParams.get('minRating');
    const availability = searchParams.get('availability'); // day of week

    // FR-15: Only VERIFIED doctors are available in patient search
    const where: any = {
      verificationStatus: 'VERIFIED',
    };

    if (department && department !== 'ALL') {
      where.department = { contains: department, mode: 'insensitive' };
    }

    if (maxFee) {
      where.consultationFee = { lte: parseFloat(maxFee) };
    }

    if (minRating) {
      where.rating = { gte: parseFloat(minRating) };
    }

    if (availability) {
      where.availableDays = { contains: availability, mode: 'insensitive' };
    }

    if (query) {
      where.OR = [
        { specialization: { contains: query, mode: 'insensitive' } },
        { hospital: { contains: query, mode: 'insensitive' } },
        { user: { name: { contains: query, mode: 'insensitive' } } },
      ];
    }

    const rawDoctors = await prisma.doctorProfile.findMany({
      where,
      select: {
        id: true,
        userId: true,
        bmdcRegNum: true,
        specialization: true,
        department: true,
        degrees: true,
        experienceYears: true,
        hospital: true,
        consultationFee: true,
        rating: true,
        totalReviews: true,
        bio: true,
        verificationStatus: true,
        availableDays: true,
        timeSlots: true,
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: { rating: 'desc' },
    });

    const doctors = await Promise.all(
      rawDoctors.map(async (doc) => {
        let avatar = doc.user.avatar;
        if (avatar && isHeicImageDataUrl(avatar)) {
          const converted = await normalizeBrowserImageDataUrl(avatar);
          if (converted !== avatar) {
            avatar = converted;
            await prisma.user.update({ where: { id: doc.user.id }, data: { avatar: converted } }).catch(() => {});
          }
        }
        return {
          ...doc,
          user: {
            ...doc.user,
            avatar,
          },
          isOnLeave: isDoctorOnLeave(doc.timeSlots),
        };
      })
    );

    return NextResponse.json({ doctors });
  } catch (error: any) {
    console.error('Fetch doctors error:', error);
    return NextResponse.json({ error: 'Failed to retrieve doctors list' }, { status: 500 });
  }
}
