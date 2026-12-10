import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isHeicImageDataUrl, normalizeBrowserImageDataUrl } from '@/lib/image-normalize';

export const dynamic = 'force-dynamic';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidImageOrPdfInput(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /^data:(image\/[a-z0-9.+-]+|application\/pdf);base64,/i.test(trimmed) ||
    isHeicImageDataUrl(trimmed) ||
    /^https?:\/\/\S+$/i.test(trimmed)
  );
}

function isValidImageInput(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed) ||
    isHeicImageDataUrl(trimmed) ||
    /^https?:\/\/\S+$/i.test(trimmed)
  );
}

async function buildPatientProfileResponse(userId: string) {
  const [dbUser, nidDoc] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatar: true,
        medicalIdCard: true,
      },
    }),
    prisma.medicalDocument.findFirst({
      where: { userId, category: 'PATIENT_NID' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        fileUrl: true,
        fileType: true,
        notes: true,
      },
    }),
  ]);

  if (!dbUser) return null;

  let resolvedAvatar = dbUser.avatar || '';
  if (resolvedAvatar && isHeicImageDataUrl(resolvedAvatar)) {
    const converted = await normalizeBrowserImageDataUrl(resolvedAvatar);
    if (converted !== resolvedAvatar) {
      resolvedAvatar = converted;
      await prisma.user.update({ where: { id: userId }, data: { avatar: converted } }).catch(() => {});
    }
  }

  let resolvedNidUrl = nidDoc?.fileUrl || '';
  let resolvedNidType = nidDoc?.fileType || '';
  if (resolvedNidUrl && isHeicImageDataUrl(resolvedNidUrl)) {
    const convertedNid = await normalizeBrowserImageDataUrl(resolvedNidUrl);
    if (convertedNid !== resolvedNidUrl) {
      resolvedNidUrl = convertedNid;
      resolvedNidType = 'image/jpeg';
      if (nidDoc) {
        await prisma.medicalDocument
          .update({
            where: { id: nidDoc.id },
            data: { fileUrl: convertedNid, fileType: 'image/jpeg', fileSize: convertedNid.length },
          })
          .catch(() => {});
      }
    }
  }

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    phone: dbUser.phone || '',
    avatar: resolvedAvatar,
    dateOfBirth: dbUser.medicalIdCard?.dateOfBirth || '',
    gender: dbUser.medicalIdCard?.gender || 'Male',
    bloodGroup: dbUser.medicalIdCard?.bloodGroup || 'O+',
    weight: dbUser.medicalIdCard?.weight || '',
    height: dbUser.medicalIdCard?.height || '',
    allergies: dbUser.medicalIdCard?.allergies || '',
    chronicConditions: dbUser.medicalIdCard?.chronicConditions || '',
    currentMedications: dbUser.medicalIdCard?.currentMedications || '',
    emergencyNotes: dbUser.medicalIdCard?.emergencyNotes || '',
    hospitalPreference: dbUser.medicalIdCard?.hospitalPreference || '',
    address: nidDoc?.notes || '',
    nidNumber: nidDoc?.title || '',
    nidDocUrl: resolvedNidUrl,
    nidFileType: resolvedNidType,
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const profile = await buildPatientProfileResponse(user.id);
    if (!profile) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    return NextResponse.json({ profile });
  } catch (error) {
    console.error('Load patient profile error:', error);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: unknown = await req.json();
    if (!isRecord(body)) {
      return NextResponse.json({ error: 'Invalid profile data' }, { status: 400 });
    }

    const userUpdateData: { name?: string; phone?: string | null; avatar?: string | null } = {};

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 80) {
        return NextResponse.json({ error: 'Enter a valid full name (2-80 characters).' }, { status: 400 });
      }
      userUpdateData.name = body.name.trim();
    }

    if (body.phone !== undefined) {
      if (typeof body.phone !== 'string' || body.phone.trim().length > 30) {
        return NextResponse.json({ error: 'Enter a valid phone number.' }, { status: 400 });
      }
      userUpdateData.phone = body.phone.trim() || null;
    }

    if (body.avatar !== undefined) {
      if (body.avatar === '' || body.avatar === null) {
        userUpdateData.avatar = null;
      } else if (isValidImageInput(body.avatar)) {
        userUpdateData.avatar = await normalizeBrowserImageDataUrl(body.avatar.trim());
      } else {
        return NextResponse.json({ error: 'Provide a valid image file or URL.' }, { status: 400 });
      }
    }

    if (Object.keys(userUpdateData).length > 0) {
      await prisma.user.update({
        where: { id: user.id },
        data: userUpdateData,
      });
    }

    // Update MedicalIdCard fields if provided
    const cardFields = [
      'dateOfBirth',
      'gender',
      'bloodGroup',
      'weight',
      'height',
      'allergies',
      'chronicConditions',
      'currentMedications',
      'emergencyNotes',
      'hospitalPreference',
    ] as const;

    const cardUpdate: Record<string, string | null> = {};
    for (const key of cardFields) {
      if (body[key] !== undefined) {
        if (typeof body[key] === 'string') {
          cardUpdate[key] = body[key].trim() || null;
        } else if (body[key] === null) {
          cardUpdate[key] = null;
        }
      }
    }

    if (Object.keys(cardUpdate).length > 0) {
      const existingCard = await prisma.medicalIdCard.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (existingCard) {
        await prisma.medicalIdCard.update({
          where: { userId: user.id },
          data: cardUpdate,
        });
      } else {
        await prisma.medicalIdCard.create({
          data: {
            userId: user.id,
            bloodGroup: cardUpdate.bloodGroup || 'O+',
            ...cardUpdate,
          },
        });
      }
    }

    // Handle NID Document & Address stored in private MedicalDocument ('PATIENT_NID')
    if (body.nidDocUrl !== undefined || body.nidNumber !== undefined || body.address !== undefined) {
      const existingNid = await prisma.medicalDocument.findFirst({
        where: { userId: user.id, category: 'PATIENT_NID' },
        orderBy: { createdAt: 'desc' },
      });

      const nextNidNumber =
        typeof body.nidNumber === 'string' ? body.nidNumber.trim() : existingNid?.title || '';
      const nextAddress =
        typeof body.address === 'string' ? body.address.trim() : existingNid?.notes || '';

      if (body.nidDocUrl === '' || body.nidDocUrl === null) {
        if (nextNidNumber || nextAddress) {
          // Clear uploaded document file while keeping NID number / address if entered
          if (existingNid) {
            await prisma.medicalDocument.update({
              where: { id: existingNid.id },
              data: {
                title: nextNidNumber || 'National ID',
                fileUrl: '',
                fileType: 'text/plain',
                fileSize: 0,
                notes: nextAddress || null,
              },
            });
          }
        } else {
          await prisma.medicalDocument.deleteMany({
            where: { userId: user.id, category: 'PATIENT_NID' },
          });
        }
      } else if (body.nidDocUrl !== undefined) {
        if (!isValidImageOrPdfInput(body.nidDocUrl)) {
          return NextResponse.json({ error: 'NID document must be a valid image or PDF file.' }, { status: 400 });
        }
        const normalizedUrl = await normalizeBrowserImageDataUrl(body.nidDocUrl.trim());
        const mimeMatch = normalizedUrl.match(/^data:([^;]+);base64,/i);
        const fileType = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/jpeg';
        const data = {
          title: nextNidNumber || 'National ID',
          category: 'PATIENT_NID',
          fileUrl: normalizedUrl,
          fileType,
          fileSize: normalizedUrl.length,
          notes: nextAddress || null,
        };
        if (existingNid) {
          await prisma.medicalDocument.update({ where: { id: existingNid.id }, data });
        } else {
          await prisma.medicalDocument.create({ data: { userId: user.id, ...data } });
        }
      } else if (existingNid) {
        await prisma.medicalDocument.update({
          where: { id: existingNid.id },
          data: {
            title: nextNidNumber || 'National ID',
            notes: nextAddress || null,
          },
        });
      } else if (nextNidNumber || nextAddress) {
        await prisma.medicalDocument.create({
          data: {
            userId: user.id,
            title: nextNidNumber || 'National ID',
            category: 'PATIENT_NID',
            fileUrl: '',
            fileType: 'text/plain',
            fileSize: 0,
            notes: nextAddress || null,
          },
        });
      }
    }

    const profile = await buildPatientProfileResponse(user.id);
    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error('Update patient profile error:', error);
    return NextResponse.json({ error: 'Failed to save profile' }, { status: 500 });
  }
}
