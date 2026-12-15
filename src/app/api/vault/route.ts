import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { resolveOwnedFamilyMemberId } from '@/lib/family-server';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const targetUserId = searchParams.get('userId');
    const rawFamilyMemberId = searchParams.get('familyMemberId');

    // NFR-07: Patient records only accessible to owning patient or authorized Doctor/Admin
    let queryUserId = user.id;
    if (targetUserId && targetUserId !== user.id) {
      if (user.role !== 'DOCTOR' && user.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Access denied to medical vault' }, { status: 403 });
      }
      queryUserId = targetUserId;
    }

    const where: any = { userId: queryUserId };
    if (queryUserId === user.id) {
      const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.error }, { status: resolved.status });
      }
      where.familyMemberId = resolved.familyMemberId;
    }
    if (category && category !== 'ALL') {
      where.category = category.toUpperCase();
    } else {
      where.category = {
        notIn: [
          'DOCTOR_SIGNATURE',
          'DOCTOR_NID',
          'DOCTOR_PASSPORT',
          'DOCTOR_SESSION_QUEUE',
          'CONSULT_GUEST_INVITE',
          'PATIENT_NID',
          'APPOINTMENT_ATTACHMENT',
          'APPOINTMENT_RX_LINK',
        ],
      };
    }

    const documents = await prisma.medicalDocument.findMany({
      where,
      orderBy: { documentDate: 'desc' }, // Chronological timeline
    });

    return NextResponse.json({ documents });
  } catch (error: any) {
    console.error('Fetch vault documents error:', error);
    return NextResponse.json({ error: 'Failed to retrieve documents' }, { status: 500 });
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
      title,
      category,
      fileUrl,
      fileType,
      fileSize,
      doctorName,
      hospital,
      documentDate,
      notes,
      familyMemberId: rawFamilyMemberId,
    } = body;

    const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
    if (!resolved.ok) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }

    // Validation per NFR-09 & FR-06
    if (!title || !category || !fileUrl) {
      return NextResponse.json(
        { error: 'Document title, category, and file URL are required' },
        { status: 400 }
      );
    }

    const typeToCheck = fileType || 'application/pdf';
    if (!ALLOWED_MIME_TYPES.includes(typeToCheck.toLowerCase())) {
      return NextResponse.json(
        { error: 'Invalid file format. Only PDF, PNG, and JPG files are supported.' },
        { status: 400 }
      );
    }

    const sizeToCheck = fileSize ? parseInt(fileSize, 10) : 1048576;
    if (sizeToCheck > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds 10MB maximum upload limit.' },
        { status: 400 }
      );
    }

    const doc = await prisma.medicalDocument.create({
      data: {
        userId: user.id,
        familyMemberId: resolved.familyMemberId,
        title,
        category: category.toUpperCase(),
        fileUrl,
        fileType: typeToCheck,
        fileSize: sizeToCheck,
        doctorName: doctorName || null,
        hospital: hospital || null,
        documentDate: documentDate ? new Date(documentDate) : new Date(),
        notes: notes || null,
      },
    });

    return NextResponse.json({ success: true, document: doc });
  } catch (error: any) {
    console.error('Vault upload error:', error);
    return NextResponse.json({ error: error.message || 'Failed to save document' }, { status: 500 });
  }
}
