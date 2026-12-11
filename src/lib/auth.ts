import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import prisma from './prisma';
import { UserSession } from './types';

const SESSION_COOKIE_NAME = 'aura_session';

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string) {
  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, userId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
  });
}

export async function clearSession() {
  const cookieStore = cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(options?: { omitMedia?: boolean }): Promise<UserSession | null> {
  try {
    const cookieStore = cookies();
    const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionToken) return null;

    if (options?.omitMedia) {
      const user = await prisma.user.findUnique({
        where: { id: sessionToken },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          doctorProfile: {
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
              verificationStatus: true,
              availableDays: true,
              timeSlots: true,
            },
          },
        },
      });

      if (!user) return null;

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as UserSession['role'],
        phone: user.phone || undefined,
        doctorProfile: user.doctorProfile as UserSession['doctorProfile'],
      };
    }

    const [user, avatarMeta] = await Promise.all([
      prisma.user.findUnique({
        where: { id: sessionToken },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          doctorProfile: {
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
            },
          },
        },
      }),
      prisma.$queryRaw<Array<{ avatar_len: number; http_url: string | null }>>`
        SELECT COALESCE(LENGTH(avatar), 0)::int AS avatar_len,
               CASE WHEN avatar ~* '^https?://' THEN avatar ELSE NULL END AS http_url
        FROM "User"
        WHERE id = ${sessionToken}
        LIMIT 1
      `,
    ]);

    if (!user) return null;

    const meta = avatarMeta[0];
    const resolvedAvatar = meta?.http_url
      ? meta.http_url
      : meta?.avatar_len > 0
        ? `/api/avatar/${user.id}?v=${meta.avatar_len}`
        : undefined;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserSession['role'],
      phone: user.phone || undefined,
      avatar: resolvedAvatar,
      doctorProfile: user.doctorProfile as UserSession['doctorProfile'],
    };
  } catch {
    return null;
  }
}
