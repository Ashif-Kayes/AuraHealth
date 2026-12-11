import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user || user.role !== 'ADMIN' || user.email.toLowerCase().trim() !== 'ashifsarkar28@gmail.com') {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const inspectId = searchParams.get('inspectId');

    if (inspectId) {
      const targetDoc = await prisma.doctorProfile.findUnique({
        where: { id: inspectId },
        include: {
          user: {
            select: { id: true, name: true, email: true, phone: true },
          },
        },
      });
      if (!targetDoc) {
        return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
      }
      const docs = await prisma.medicalDocument.findMany({
        where: {
          userId: targetDoc.userId,
          category: { in: ['DOCTOR_NID', 'DOCTOR_PASSPORT', 'DOCTOR_SIGNATURE'] },
        },
        orderBy: { createdAt: 'desc' },
      });
      const nid = docs.find((d) => d.category === 'DOCTOR_NID');
      const passport = docs.find((d) => d.category === 'DOCTOR_PASSPORT');
      const sig = docs.find((d) => d.category === 'DOCTOR_SIGNATURE');

      return NextResponse.json({
        doctor: {
          ...targetDoc,
          nidNumber: nid?.title && nid.title !== 'National ID' ? nid.title : null,
          nidDocUrl: nid?.fileUrl || null,
          nidFileType: nid?.fileType || null,
          passportNumber: passport?.title && passport.title !== 'Passport' ? passport.title : null,
          passportDocUrl: passport?.fileUrl || null,
          passportFileType: passport?.fileType || null,
          signatureUrl: sig?.fileUrl || null,
        },
      });
    }

    const rawDoctors = await prisma.doctorProfile.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const doctorUserIds = Array.from(new Set(rawDoctors.map((d) => d.userId)));

    const [avatarMeta, privateDocs] = await Promise.all([
      doctorUserIds.length
        ? prisma.$queryRaw<Array<{ id: string; avatar_len: number; http_url: string | null }>>`
            SELECT id,
                   COALESCE(LENGTH(avatar), 0)::int AS avatar_len,
                   CASE WHEN avatar ~* '^https?://' THEN avatar ELSE NULL END AS http_url
            FROM "User"
            WHERE id IN (${Prisma.join(doctorUserIds)})
          `
        : [],
      doctorUserIds.length
        ? prisma.medicalDocument.findMany({
            where: {
              userId: { in: doctorUserIds },
              category: { in: ['DOCTOR_NID', 'DOCTOR_PASSPORT', 'DOCTOR_SIGNATURE'] },
            },
            orderBy: { createdAt: 'desc' },
          })
        : [],
    ]);

    const avatarMap = new Map<string, string>();
    for (const row of avatarMeta) {
      if (row.http_url) avatarMap.set(row.id, row.http_url);
      else if (row.avatar_len > 0) avatarMap.set(row.id, `/api/avatar/${row.id}?v=${row.avatar_len}`);
    }

    const nidByUser = new Map<string, (typeof privateDocs)[number]>();
    const passportByUser = new Map<string, (typeof privateDocs)[number]>();
    const sigByUser = new Map<string, (typeof privateDocs)[number]>();
    for (const doc of privateDocs) {
      if (doc.category === 'DOCTOR_NID' && !nidByUser.has(doc.userId)) nidByUser.set(doc.userId, doc);
      if (doc.category === 'DOCTOR_PASSPORT' && !passportByUser.has(doc.userId)) passportByUser.set(doc.userId, doc);
      if (doc.category === 'DOCTOR_SIGNATURE' && !sigByUser.has(doc.userId)) sigByUser.set(doc.userId, doc);
    }

    const doctors = rawDoctors.map((doc) => {
      const nid = nidByUser.get(doc.userId);
      const passport = passportByUser.get(doc.userId);
      const sig = sigByUser.get(doc.userId);
      const resolvedAvatar = avatarMap.get(doc.userId);

      const nidNum = nid?.title && nid.title !== 'National ID' ? nid.title : null;
      const passportNum = passport?.title && passport.title !== 'Passport' ? passport.title : null;

      const hasBmdc = Boolean(doc.bmdcRegNum?.trim());
      const hasCertificate = Boolean(doc.certificateUrl?.trim());
      const hasNidOrPassport = Boolean(nid?.fileUrl || nidNum || passport?.fileUrl || passportNum);
      const hasSignature = Boolean(sig?.fileUrl?.trim());
      const hasAvatar = Boolean(resolvedAvatar);
      const hasPhone = Boolean(doc.user.phone?.trim());
      const checks = [hasBmdc, hasCertificate, hasNidOrPassport, hasSignature, hasAvatar, hasPhone];
      const passedCount = checks.filter(Boolean).length;
      const isPending = doc.verificationStatus === 'PENDING';

      return {
        ...doc,
        // Keep heavy certificate/document payloads on PENDING queue; processed doctors load on demand via ?inspectId
        certificateUrl: isPending ? doc.certificateUrl : undefined,
        user: {
          ...doc.user,
          avatar: resolvedAvatar,
        },
        nidNumber: nidNum,
        nidDocUrl: isPending ? nid?.fileUrl || null : null,
        nidFileType: nid?.fileType || null,
        passportNumber: passportNum,
        passportDocUrl: isPending ? passport?.fileUrl || null : null,
        passportFileType: passport?.fileType || null,
        signatureUrl: isPending ? sig?.fileUrl || null : null,
        verificationChecklist: {
          hasBmdc,
          hasCertificate,
          hasNidOrPassport,
          hasSignature,
          hasAvatar,
          hasPhone,
          passedCount,
          totalCount: checks.length,
          isReadyToApprove: hasBmdc && hasCertificate && hasNidOrPassport && hasSignature && hasPhone,
        },
      };
    });

    return NextResponse.json({ doctors });
  } catch (error) {
    console.error('Admin fetch doctors error:', error);
    return NextResponse.json({ error: 'Failed to retrieve doctors for admin' }, { status: 500 });
  }
}
