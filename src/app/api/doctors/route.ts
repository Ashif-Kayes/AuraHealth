export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getDoctorBookingSettings, isDoctorOnLeave } from '@/lib/doctor-schedule';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const department = searchParams.get('department');
    const query = searchParams.get('query');
    const maxFee = searchParams.get('maxFee');
    const minRating = searchParams.get('minRating');
    const availability = searchParams.get('availability'); // day of week

    // FR-15: Only VERIFIED doctors are available in patient search
    const where: Prisma.DoctorProfileWhereInput = {
      verificationStatus: 'VERIFIED',
    };

    if (department && department !== 'ALL') {
      where.department = { contains: department, mode: 'insensitive' };
    }

    if (maxFee && maxFee !== 'ALL') {
      const parsedFee = parseFloat(maxFee);
      if (!Number.isNaN(parsedFee)) {
        where.consultationFee = { lte: parsedFee };
      }
    }

    if (minRating) {
      const parsedRating = parseFloat(minRating);
      if (!Number.isNaN(parsedRating) && parsedRating > 0) {
        where.rating = { gte: parsedRating };
      }
    }

    if (availability) {
      where.availableDays = { contains: availability, mode: 'insensitive' };
    }

    if (query) {
      where.OR = [
        { specialization: { contains: query, mode: 'insensitive' } },
        { department: { contains: query, mode: 'insensitive' } },
        { hospital: { contains: query, mode: 'insensitive' } },
        { degrees: { contains: query, mode: 'insensitive' } },
        { bmdcRegNum: { contains: query, mode: 'insensitive' } },
        { bio: { contains: query, mode: 'insensitive' } },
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
          },
        },
      },
      orderBy: { rating: 'desc' },
    });

    const userIds = rawDoctors.map((d) => d.user.id);
    const avatarMeta = userIds.length
      ? await prisma.$queryRaw<Array<{ id: string; avatar_len: number; http_url: string | null }>>`
          SELECT id,
                 COALESCE(LENGTH(avatar), 0)::int AS avatar_len,
                 CASE WHEN avatar ~* '^https?://' THEN avatar ELSE NULL END AS http_url
          FROM "User"
          WHERE id IN (${Prisma.join(userIds)})
        `
      : [];

    const avatarMap = new Map<string, string>();
    for (const row of avatarMeta) {
      if (row.http_url) {
        avatarMap.set(row.id, row.http_url);
      } else if (row.avatar_len > 0) {
        avatarMap.set(row.id, `/api/avatar/${row.id}?v=${row.avatar_len}`);
      }
    }

    const doctors = rawDoctors.map((doc) => {
      const settings = getDoctorBookingSettings(doc.timeSlots);
      return {
        ...doc,
        user: {
          ...doc.user,
          avatar: avatarMap.get(doc.user.id) || undefined,
        },
        isOnLeave: isDoctorOnLeave(doc.timeSlots),
        bookingMode: settings.bookingMode,
        maxPerSlot: settings.maxPerSlot,
        slotDurationMinutes: settings.slotDurationMinutes,
      };
    });

    return NextResponse.json({ doctors });
  } catch (error) {
    console.error('Fetch doctors error:', error);
    return NextResponse.json({ error: 'Failed to retrieve doctors list' }, { status: 500 });
  }
}
