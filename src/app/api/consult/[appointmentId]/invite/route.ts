export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import {
  getConsultGuests,
  removeConsultGuestInvite,
  upsertConsultGuestInvite,
} from '@/lib/consult-invites';

export async function GET(
  req: Request,
  context: { params: { appointmentId: string } }
) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: context.params.appointmentId },
      select: {
        id: true,
        patientId: true,
        doctorId: true,
        status: true,
        doctor: { select: { userId: true } },
      },
    });
    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    const isPrimaryDoctor = user.role === 'DOCTOR' && user.doctorProfile?.id === appointment.doctorId;
    const isPrimaryPatient = appointment.patientId === user.id;
    const guests = await getConsultGuests(appointment.id);
    const isInvitedGuest = guests.some((g) => g.userId === user.id);

    if (!isPrimaryDoctor && !isPrimaryPatient && !isInvitedGuest) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode'); // 'relative' | 'specialist'
    const search = (searchParams.get('search') || '').trim();

    let candidates: Array<{
      userId: string;
      name: string;
      email: string;
      subtitle: string;
      roleTag: 'RELATIVE' | 'SPECIALIST';
    }> = [];

    if (mode === 'specialist' && isPrimaryDoctor) {
      const docs = await prisma.doctorProfile.findMany({
        where: {
          verificationStatus: 'VERIFIED',
          userId: { not: user.id },
          ...(search
            ? {
                OR: [
                  { specialization: { contains: search, mode: 'insensitive' } },
                  { department: { contains: search, mode: 'insensitive' } },
                  { hospital: { contains: search, mode: 'insensitive' } },
                  { bmdcRegNum: { contains: search, mode: 'insensitive' } },
                  { user: { name: { contains: search, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        select: {
          specialization: true,
          department: true,
          hospital: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { rating: 'desc' },
        take: 25,
      });

      candidates = docs.map((d) => ({
        userId: d.user.id,
        name: d.user.name,
        email: d.user.email,
        subtitle: `${d.specialization} · ${d.department}${d.hospital ? ` · ${d.hospital}` : ''}`,
        roleTag: 'SPECIALIST',
      }));
    } else if (mode === 'relative' && isPrimaryPatient && search.length >= 2) {
      const relatives = await prisma.user.findMany({
        where: {
          role: 'PATIENT',
          id: { not: user.id },
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, email: true, phone: true },
        orderBy: { name: 'asc' },
        take: 15,
      });

      candidates = relatives.map((r) => ({
        userId: r.id,
        name: r.name,
        email: r.email,
        subtitle: r.phone ? `${r.email} · ${r.phone}` : r.email,
        roleTag: 'RELATIVE',
      }));
    }

    return NextResponse.json({ guests, candidates });
  } catch (err) {
    console.error('Consult invite GET error:', err);
    return NextResponse.json({ error: 'Failed to load consultation invites.' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: { appointmentId: string } }
) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: context.params.appointmentId },
      select: {
        id: true,
        patientId: true,
        doctorId: true,
        status: true,
        doctor: { select: { userId: true } },
      },
    });
    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    if (appointment.status === 'CANCELLED' || appointment.status === 'COMPLETED') {
      return NextResponse.json(
        { error: 'Cannot invite participants to a closed consultation.' },
        { status: 400 }
      );
    }

    const isPrimaryDoctor = user.role === 'DOCTOR' && user.doctorProfile?.id === appointment.doctorId;
    const isPrimaryPatient = appointment.patientId === user.id;

    if (!isPrimaryDoctor && !isPrimaryPatient) {
      return NextResponse.json(
        { error: 'Only the primary patient or attending doctor can invite participants.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
    const targetEmail = typeof body.targetEmail === 'string' ? body.targetEmail.trim().toLowerCase() : '';

    if (!targetUserId && !targetEmail) {
      return NextResponse.json({ error: 'Select a user or enter their account email.' }, { status: 400 });
    }

    if (isPrimaryPatient) {
      const target = await prisma.user.findFirst({
        where: targetUserId
          ? { id: targetUserId }
          : {
              OR: [
                { email: { equals: targetEmail, mode: 'insensitive' } },
                { phone: targetEmail },
              ],
            },
        select: { id: true, name: true, email: true, role: true },
      });

      if (!target) {
        return NextResponse.json(
          { error: 'No AuraHealth patient account found with that email or phone.' },
          { status: 404 }
        );
      }
      if (target.id === user.id || target.id === appointment.doctor?.userId) {
        return NextResponse.json({ error: 'That person is already part of this consultation.' }, { status: 400 });
      }
      if (target.role !== 'PATIENT') {
        return NextResponse.json(
          { error: 'Relative invite requires a Patient account.' },
          { status: 400 }
        );
      }

      const invite = await upsertConsultGuestInvite({
        guestUserId: target.id,
        appointmentId: appointment.id,
        roleTag: 'RELATIVE',
        invitedByUserId: user.id,
        invitedByName: user.name,
        guestName: target.name,
        guestEmail: target.email,
        guestRole: 'PATIENT',
        specialtyLabel: 'Patient Relative / Family Support',
      });

      await prisma.auditLog.create({
        data: {
          action: 'CONSULT_RELATIVE_INVITED',
          actorRole: 'PATIENT',
          details: `Patient ${user.name} invited relative ${target.name} (${target.email}) to consultation ${appointment.id}.`,
        },
      });

      const guests = await getConsultGuests(appointment.id);
      return NextResponse.json({
        success: true,
        invite,
        guests,
        message: `${target.name} invited! They can tap Join Call from their Dashboard or open the shared call link.`,
      });
    }

    // Primary Doctor inviting a Senior Specialist Doctor
    const targetDoc = await prisma.doctorProfile.findFirst({
      where: {
        verificationStatus: 'VERIFIED',
        ...(targetUserId
          ? { userId: targetUserId }
          : {
              user: {
                email: { equals: targetEmail, mode: 'insensitive' },
              },
            }),
      },
      select: {
        specialization: true,
        department: true,
        hospital: true,
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    if (!targetDoc) {
      return NextResponse.json(
        { error: 'No verified doctor found for this specialist request.' },
        { status: 404 }
      );
    }
    if (targetDoc.user.id === user.id || targetDoc.user.id === appointment.patientId) {
      return NextResponse.json({ error: 'That user is already in this consultation.' }, { status: 400 });
    }

    const specialtyLabel = `${targetDoc.specialization} (${targetDoc.department})`;
    const invite = await upsertConsultGuestInvite({
      guestUserId: targetDoc.user.id,
      appointmentId: appointment.id,
      roleTag: 'SPECIALIST',
      invitedByUserId: user.id,
      invitedByName: user.name,
      guestName: targetDoc.user.name,
      guestEmail: targetDoc.user.email,
      guestRole: 'DOCTOR',
      specialtyLabel: `Senior Specialist · ${specialtyLabel}`,
    });

    await prisma.auditLog.create({
      data: {
        action: 'CONSULT_SPECIALIST_INVITED',
        actorRole: 'DOCTOR',
        details: `Dr. ${user.name} invited senior specialist Dr. ${targetDoc.user.name} (${specialtyLabel}) to consultation ${appointment.id}.`,
      },
    });

    const guests = await getConsultGuests(appointment.id);
    return NextResponse.json({
      success: true,
      invite,
      guests,
      message: `Dr. ${targetDoc.user.name} invited! They can join directly from their Doctor Dashboard.`,
    });
  } catch (err) {
    console.error('Consult invite POST error:', err);
    return NextResponse.json({ error: 'Failed to invite participant.' }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: { appointmentId: string } }
) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const guestUserId = searchParams.get('guestUserId') || '';
    if (!guestUserId) {
      return NextResponse.json({ error: 'guestUserId is required.' }, { status: 400 });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: context.params.appointmentId },
      select: { id: true, patientId: true, doctorId: true },
    });
    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    const isPrimaryDoctor = user.role === 'DOCTOR' && user.doctorProfile?.id === appointment.doctorId;
    const isPrimaryPatient = appointment.patientId === user.id;
    const isSelfGuest = user.id === guestUserId;

    if (!isPrimaryDoctor && !isPrimaryPatient && !isSelfGuest) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await removeConsultGuestInvite(appointment.id, guestUserId);
    const guests = await getConsultGuests(appointment.id);
    return NextResponse.json({ success: true, guests });
  } catch (err) {
    console.error('Consult invite DELETE error:', err);
    return NextResponse.json({ error: 'Failed to remove invited participant.' }, { status: 500 });
  }
}
