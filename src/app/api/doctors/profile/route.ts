import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { comparePassword, getCurrentUser, hashPassword } from '@/lib/auth';
import {
  availableDayNames,
  isDoctorOnLeave,
  parseDoctorSchedule,
  serializeDoctorSchedule,
  WEEK_DAYS,
  WeeklySchedule,
} from '@/lib/doctor-schedule';

export const dynamic = 'force-dynamic';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidImageInput(value: unknown, maxLength = 750_000): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return false;
  return (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/jpg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    /^https?:\/\/\S+$/i.test(trimmed)
  );
}

async function buildPrivateDoctorProfileResponse(doctorId: string, userId: string) {
  const [profile, signatureDoc, appointments, totalPrescriptions] = await Promise.all([
    prisma.doctorProfile.findUnique({
      where: { id: doctorId },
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
    }),
    prisma.medicalDocument.findFirst({
      where: { userId, category: 'DOCTOR_SIGNATURE' },
      orderBy: { createdAt: 'desc' },
      select: { fileUrl: true },
    }),
    prisma.appointment.findMany({
      where: { doctorId },
      select: { status: true, isPaid: true, consultationFee: true },
    }),
    prisma.prescription.count({ where: { doctorId } }),
  ]);

  if (!profile) return null;

  const confirmedAppointments = appointments.filter((a) => a.status === 'CONFIRMED').length;
  const completedAppointments = appointments.filter((a) => a.status === 'COMPLETED').length;
  const paidAppointments = appointments.filter((a) => a.isPaid && a.status !== 'CANCELLED').length;
  const totalRevenueBDT = appointments
    .filter((a) => a.isPaid && a.status !== 'CANCELLED')
    .reduce((sum, a) => sum + (a.consultationFee || 0), 0);

  return {
    id: profile.id,
    userId: profile.userId,
    name: profile.user.name,
    email: profile.user.email,
    phone: profile.user.phone || '',
    avatar: profile.user.avatar || '',
    bmdcRegNum: profile.bmdcRegNum,
    verificationStatus: profile.verificationStatus,
    verificationNotes: profile.verificationNotes || '',
    specialization: profile.specialization,
    department: profile.department,
    degrees: profile.degrees,
    experienceYears: profile.experienceYears,
    hospital: profile.hospital,
    bio: profile.bio || '',
    consultationFee: profile.consultationFee,
    rating: profile.rating,
    totalReviews: profile.totalReviews,
    isOnLeave: isDoctorOnLeave(profile.timeSlots),
    schedule: parseDoctorSchedule(profile.timeSlots, profile.availableDays),
    signatureUrl: signatureDoc?.fileUrl || '',
    analytics: {
      totalAppointments: appointments.length,
      confirmedAppointments,
      completedAppointments,
      paidAppointments,
      totalRevenueBDT,
      totalPrescriptions,
    },
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only signed-in doctors can manage their profile.' }, { status: 403 });
    }

    const profile = await buildPrivateDoctorProfileResponse(user.doctorProfile.id, user.id);
    if (!profile) return NextResponse.json({ error: 'Doctor profile not found.' }, { status: 404 });

    return NextResponse.json({ profile });
  } catch (error) {
    console.error('Load doctor profile settings error:', error);
    return NextResponse.json({ error: 'Failed to load doctor profile settings.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only signed-in doctors can update their profile.' }, { status: 403 });
    }

    const body: unknown = await req.json();
    if (!isRecord(body)) return NextResponse.json({ error: 'Invalid profile payload.' }, { status: 400 });

    const existing = await prisma.doctorProfile.findUnique({
      where: { id: user.doctorProfile.id },
      include: { user: { select: { name: true, phone: true, avatar: true, password: true } } },
    });
    if (!existing) return NextResponse.json({ error: 'Doctor profile not found.' }, { status: 404 });

    // Optional password change block
    if (body.currentPassword !== undefined || body.newPassword !== undefined) {
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (!currentPassword || !newPassword) {
        return NextResponse.json({ error: 'Both current password and new password are required.' }, { status: 400 });
      }
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'New password must be at least 6 characters long.' }, { status: 400 });
      }
      const isMatch = await comparePassword(currentPassword, existing.user.password);
      if (!isMatch) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
      }
      const hashedPassword = await hashPassword(newPassword);
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });
      await prisma.auditLog.create({
        data: {
          action: 'DOCTOR_PASSWORD_CHANGED',
          actorRole: 'DOCTOR',
          details: `Doctor ${existing.user.name} (${user.id}) updated their account password.`,
        },
      });
      if (body.consultationFee === undefined && body.schedule === undefined && body.name === undefined) {
        return NextResponse.json({ success: true, message: 'Password updated securely.' });
      }
    }

    const userUpdateData: { name?: string; phone?: string | null; avatar?: string | null } = {};
    const profileUpdateData: {
      specialization?: string;
      department?: string;
      degrees?: string;
      experienceYears?: number;
      hospital?: string;
      bio?: string | null;
      consultationFee?: number;
      availableDays?: string;
      timeSlots?: string;
    } = {};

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
        userUpdateData.avatar = body.avatar.trim();
      } else {
        return NextResponse.json({ error: 'Provide a valid image URL or PNG/JPG upload (under 500 KB).' }, { status: 400 });
      }
    }

    const textFields: Array<['specialization' | 'department' | 'degrees' | 'hospital', string, number]> = [
      ['specialization', 'Specialization', 120],
      ['department', 'Department', 80],
      ['degrees', 'Degrees / Qualifications', 180],
      ['hospital', 'Hospital / Chamber', 160],
    ];
    for (const [key, label, maxLen] of textFields) {
      if (body[key] !== undefined) {
        const val = body[key];
        if (typeof val !== 'string' || val.trim().length < 2 || val.trim().length > maxLen) {
          return NextResponse.json({ error: `${label} must be 2-${maxLen} characters.` }, { status: 400 });
        }
        profileUpdateData[key] = val.trim();
      }
    }

    if (body.experienceYears !== undefined) {
      const exp = body.experienceYears;
      if (typeof exp !== 'number' || !Number.isInteger(exp) || exp < 0 || exp > 75) {
        return NextResponse.json({ error: 'Enter valid years of experience (0-75).' }, { status: 400 });
      }
      profileUpdateData.experienceYears = exp;
    }

    if (body.bio !== undefined) {
      if (typeof body.bio !== 'string' || body.bio.trim().length > 1000) {
        return NextResponse.json({ error: 'Bio must be under 1000 characters.' }, { status: 400 });
      }
      profileUpdateData.bio = body.bio.trim() || null;
    }

    if (body.consultationFee !== undefined) {
      const fee = body.consultationFee;
      if (typeof fee !== 'number' || !Number.isFinite(fee) || fee < 0 || fee > 1_000_000) {
        return NextResponse.json({ error: 'Enter a valid consultation fee.' }, { status: 400 });
      }
      profileUpdateData.consultationFee = fee;
    }

    const nextSchedule = body.schedule !== undefined
      ? (() => {
          if (!isRecord(body.schedule)) return null;
          const built = {} as WeeklySchedule;
          const timePattern = /^(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)$/i;
          for (const day of WEEK_DAYS) {
            const slots = body.schedule[day];
            if (!Array.isArray(slots) || slots.length > 20 || slots.some((slot: unknown) => typeof slot !== 'string' || !timePattern.test(slot.trim()))) {
              return day;
            }
            built[day] = Array.from(
              new Set(slots.map((slot: string) => slot.trim().replace(/\s?(am|pm)$/i, (period) => ` ${period.trim().toUpperCase()}`)))
            );
          }
          return built;
        })()
      : parseDoctorSchedule(existing.timeSlots, existing.availableDays);

    if (typeof nextSchedule === 'string') {
      return NextResponse.json({ error: `Check the time slots entered for ${nextSchedule}.` }, { status: 400 });
    }
    if (!nextSchedule) {
      return NextResponse.json({ error: 'Provide available time slots for each day.' }, { status: 400 });
    }

    const nextOnLeave = typeof body.isOnLeave === 'boolean' ? body.isOnLeave : isDoctorOnLeave(existing.timeSlots);

    if (body.schedule !== undefined || body.isOnLeave !== undefined) {
      profileUpdateData.availableDays = availableDayNames(nextSchedule).join(', ');
      profileUpdateData.timeSlots = serializeDoctorSchedule(nextSchedule, nextOnLeave);
    }

    if (Object.keys(userUpdateData).length > 0) {
      await prisma.user.update({
        where: { id: user.id },
        data: userUpdateData,
      });
    }

    if (Object.keys(profileUpdateData).length > 0) {
      await prisma.doctorProfile.update({
        where: { id: user.doctorProfile.id },
        data: profileUpdateData,
      });
    }

    // Handle private doctor digital signature (PNG/JPG stored privately in MedicalDocument)
    if (body.signatureUrl !== undefined) {
      if (body.signatureUrl === '' || body.signatureUrl === null) {
        await prisma.medicalDocument.deleteMany({
          where: { userId: user.id, category: 'DOCTOR_SIGNATURE' },
        });
      } else if (
        typeof body.signatureUrl === 'string' &&
        (body.signatureUrl.startsWith('data:image/png;base64,') ||
          body.signatureUrl.startsWith('data:image/jpeg;base64,') ||
          body.signatureUrl.startsWith('data:image/jpg;base64,')) &&
        body.signatureUrl.length <= 750_000
      ) {
        const existingSig = await prisma.medicalDocument.findFirst({
          where: { userId: user.id, category: 'DOCTOR_SIGNATURE' },
          select: { id: true },
        });
        const sigData = {
          title: 'Doctor Digital Signature',
          category: 'DOCTOR_SIGNATURE',
          fileUrl: body.signatureUrl,
          fileType: body.signatureUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
          fileSize: body.signatureUrl.length,
          description: 'Private verified signature embedded on official AuraHealth E-Prescriptions.',
        };
        if (existingSig) {
          await prisma.medicalDocument.update({ where: { id: existingSig.id }, data: sigData });
        } else {
          await prisma.medicalDocument.create({
            data: { userId: user.id, ...sigData },
          });
        }
      } else {
        return NextResponse.json(
          { error: 'Digital signature must be a PNG or JPG image under 500 KB.' },
          { status: 400 }
        );
      }
    }

    const updatedProfile = await buildPrivateDoctorProfileResponse(user.doctorProfile.id, user.id);
    return NextResponse.json({
      success: true,
      profile: updatedProfile,
    });
  } catch (error) {
    console.error('Update doctor profile settings error:', error);
    return NextResponse.json({ error: 'Failed to save doctor profile settings.' }, { status: 500 });
  }
}
