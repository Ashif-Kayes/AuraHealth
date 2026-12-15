import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { isHeicImageDataUrl, normalizeBrowserImageDataUrl } from '@/lib/image-normalize';
import { emptyWeeklySchedule, serializeDoctorSchedule } from '@/lib/doctor-schedule';

function isValidMediaInput(value: unknown, allowPdf = false): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed) ||
    (allowPdf && /^data:application\/pdf;base64,/i.test(trimmed)) ||
    isHeicImageDataUrl(trimmed) ||
    /^https?:\/\/\S+$/i.test(trimmed)
  );
}

async function normalizeRegistrationDoc(rawUrl: string) {
  const trimmed = await normalizeBrowserImageDataUrl(rawUrl.trim());
  const mimeMatch = trimmed.match(/^data:([^;]+);base64,/i);
  const fileType = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/jpeg';
  return { url: trimmed, fileType, fileSize: trimmed.length };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      name,
      email,
      password,
      role = 'PATIENT',
      phone,
      avatar,
      // Doctor specific fields
      bmdcRegNum,
      certificateUrl,
      specialization,
      department,
      degrees,
      hospital,
      consultationFee,
      experienceYears,
      bio,
      nidNumber,
      nidDocUrl,
      passportNumber,
      passportDocUrl,
      signatureUrl,
    } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Name, email, and password are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // Enforce email verification code check
    const verifiedRecord = await prisma.emailVerification.findFirst({
      where: {
        email: cleanEmail,
        verified: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!verifiedRecord) {
      // Check if code was passed directly in body
      const codeToTest = body.verificationCode || body.code;
      if (codeToTest) {
        const directMatch = await prisma.emailVerification.findFirst({
          where: {
            email: cleanEmail,
            code: codeToTest.toString().trim(),
            expiresAt: { gte: new Date() },
          },
        });
        if (!directMatch) {
          return NextResponse.json(
            { error: 'ভুল অথবা মেয়াদোত্তীর্ণ ভেরিফিকেশন কোড। অনুগ্রহ করে সঠিক ৬-সংখ্যার কোডটি যাচাই করুন।' },
            { status: 400 }
          );
        }
      } else {
        return NextResponse.json(
          { error: 'অনুগ্রহ করে প্রথমে আপনার ইমেইলে প্রেরিত ৬-সংখ্যার ভেরিফিকেশন কোডটি যাচাই করুন।' },
          { status: 400 }
        );
      }
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // Check unique BMDC if registering as Doctor
    if (role === 'DOCTOR') {
      if (!bmdcRegNum || !specialization || !department) {
        return NextResponse.json(
          { error: 'BMDC registration number, specialization, and department are required for doctors' },
          { status: 400 }
        );
      }

      const existingBmdc = await prisma.doctorProfile.findUnique({
        where: { bmdcRegNum: bmdcRegNum.trim() },
      });

      if (existingBmdc) {
        return NextResponse.json(
          { error: 'A doctor profile with this BMDC registration number is already registered' },
          { status: 409 }
        );
      }
    }

    const hashedPassword = await hashPassword(password);

    const normalizedAvatar = isValidMediaInput(avatar, false)
      ? await normalizeBrowserImageDataUrl(avatar.trim())
      : null;

    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        phone,
        avatar: normalizedAvatar,
        role: role === 'DOCTOR' ? 'DOCTOR' : 'PATIENT',
      },
    });

    let doctorProfile = null;
    if (role === 'DOCTOR') {
      const normalizedCertificate = isValidMediaInput(certificateUrl, true)
        ? (await normalizeRegistrationDoc(certificateUrl)).url
        : null;

      doctorProfile = await prisma.doctorProfile.create({
        data: {
          userId: user.id,
          bmdcRegNum: bmdcRegNum.trim(),
          certificateUrl: normalizedCertificate,
          specialization,
          department,
          degrees: degrees || 'MBBS',
          hospital: hospital || 'General Practice',
          consultationFee: consultationFee ? parseFloat(consultationFee) : 800,
          experienceYears: experienceYears ? parseInt(experienceYears, 10) : 3,
          bio: bio || '',
          availableDays: '',
          timeSlots: serializeDoctorSchedule(emptyWeeklySchedule()),
          verificationStatus: 'PENDING', // Strict rule: starts in PENDING status
        },
      });

      // Store confidential Doctor identity documents & digital signature when provided during sign up
      const cleanNidNum = typeof nidNumber === 'string' ? nidNumber.trim() : '';
      if (isValidMediaInput(nidDocUrl, true) || cleanNidNum) {
        const nid = isValidMediaInput(nidDocUrl, true)
          ? await normalizeRegistrationDoc(nidDocUrl)
          : { url: '', fileType: 'text/plain', fileSize: 0 };
        await prisma.medicalDocument.create({
          data: {
            userId: user.id,
            title: cleanNidNum || 'National ID',
            category: 'DOCTOR_NID',
            fileUrl: nid.url,
            fileType: nid.fileType,
            fileSize: nid.fileSize,
            notes: 'Confidential doctor national id verification document.',
          },
        });
      }

      const cleanPassportNum = typeof passportNumber === 'string' ? passportNumber.trim() : '';
      if (isValidMediaInput(passportDocUrl, true) || cleanPassportNum) {
        const passport = isValidMediaInput(passportDocUrl, true)
          ? await normalizeRegistrationDoc(passportDocUrl)
          : { url: '', fileType: 'text/plain', fileSize: 0 };
        await prisma.medicalDocument.create({
          data: {
            userId: user.id,
            title: cleanPassportNum || 'Passport',
            category: 'DOCTOR_PASSPORT',
            fileUrl: passport.url,
            fileType: passport.fileType,
            fileSize: passport.fileSize,
            notes: 'Confidential doctor passport verification document.',
          },
        });
      }

      if (isValidMediaInput(signatureUrl, false)) {
        const sig = await normalizeRegistrationDoc(signatureUrl);
        await prisma.medicalDocument.create({
          data: {
            userId: user.id,
            title: 'Doctor Digital Signature',
            category: 'DOCTOR_SIGNATURE',
            fileUrl: sig.url,
            fileType: sig.fileType,
            fileSize: sig.fileSize,
          },
        });
      }

      // Audit log (NFR-15)
      await prisma.auditLog.create({
        data: {
          action: 'DOCTOR_REGISTRATION_SUBMITTED',
          actorRole: 'DOCTOR',
          details: `Doctor ${name} registered with BMDC: ${bmdcRegNum}. Verification status is PENDING awaiting Admin approval.`,
        },
      });
    }

    // Clean up consumed email verification codes
    await prisma.emailVerification.deleteMany({
      where: { email: cleanEmail },
    });

    // Do not create session automatically on registration.
    // Users must manually sign in using their registered credentials.

    return NextResponse.json({
      success: true,
      requiresApproval: role === 'DOCTOR',
      message:
        role === 'DOCTOR'
          ? 'Doctor account created! Your profile is waiting for admin approval. Once approved, you can sign in.'
          : 'Registration successful! Please sign in with your email and password.',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        doctorProfile,
      },
    });
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: error.message || 'Registration failed' }, { status: 500 });
  }
}
