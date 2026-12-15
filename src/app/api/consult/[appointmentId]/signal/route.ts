export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getConsultationAccessStatus, parseSlotTokenLabel } from '@/lib/doctor-schedule';
import {
  buildAppointmentPatientBrief,
  getSessionQueueState,
  resolveSessionQueueMetrics,
} from '@/lib/queue-service';
import { getConsultGuests, updateConsultGuestPeer } from '@/lib/consult-invites';

export interface StoredConsultMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'PATIENT' | 'DOCTOR';
  text: string;
  time: string;
}

function parseChatMessages(raw: string | null | undefined): StoredConsultMessage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function authorizeParticipant(appointmentId: string) {
  const user = await getCurrentUser({ omitMedia: true });
  if (!user) {
    return { ok: false as const, status: 401, error: 'Unauthorized' };
  }

  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      patientId: true,
      familyMemberId: true,
      doctorId: true,
      appointmentDate: true,
      timeSlot: true,
      status: true,
      consultationType: true,
      consultationFee: true,
      isPaid: true,
      problemDescription: true,
      meetingRoomId: true,
      createdAt: true,
      doctorPeerId: true,
      patientPeerId: true,
      consultChatJson: true,
      patient: {
        select: { id: true, name: true, email: true },
      },
      doctor: {
        select: {
          id: true,
          userId: true,
          specialization: true,
          department: true,
          hospital: true,
          timeSlots: true,
          availableDays: true,
          user: { select: { name: true } },
        },
      },
    },
  });

  if (!appointment) {
    return { ok: false as const, status: 404, error: 'Appointment not found' };
  }

  const guests = await getConsultGuests(appointment.id);
  const guestRecord = guests.find((g) => g.userId === user.id) || null;
  const isDoctor = user.role === 'DOCTOR' && user.doctorProfile?.id === appointment.doctorId;
  const isPatient = appointment.patientId === user.id;

  if (!isDoctor && !isPatient && !guestRecord) {
    return { ok: false as const, status: 403, error: 'Forbidden' };
  }

  const isDoctorRole = isDoctor || guestRecord?.roleTag === 'SPECIALIST';

  const { baseSlot, serialNumber } = parseSlotTokenLabel(appointment.timeSlot);
  const [siblingApts, queueState] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        doctorId: appointment.doctorId,
        appointmentDate: appointment.appointmentDate,
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      select: {
        id: true,
        appointmentDate: true,
        timeSlot: true,
        status: true,
        patient: { select: { name: true } },
      },
    }),
    appointment.doctor?.userId && baseSlot
      ? getSessionQueueState(appointment.doctor.userId, appointment.appointmentDate, baseSlot)
      : Promise.resolve({ activeAppointmentId: null, calledAtIso: null, heldIds: [], extendedMinutes: 0 }),
  ]);

  const sessionApts = siblingApts.filter((a) => parseSlotTokenLabel(a.timeSlot).baseSlot === baseSlot);
  const queueMetrics = resolveSessionQueueMetrics(sessionApts, queueState, appointment.doctor?.timeSlots);
  const myQueue = queueMetrics.get(appointment.id);

  const access = getConsultationAccessStatus(
    appointment.appointmentDate,
    appointment.timeSlot,
    appointment.doctor?.timeSlots,
    appointment.status,
    undefined,
    new Date(),
    {
      isDoctor: isDoctorRole,
      mySerial: myQueue?.serialNumber ?? serialNumber,
      nowServingSerial: myQueue?.nowServingSerial ?? null,
      patientsAhead: myQueue?.patientsAhead ?? 0,
      isMyTurn: isDoctorRole ? true : myQueue ? myQueue.isMyTurn : true,
      isHeld: isDoctorRole ? false : myQueue ? myQueue.isHeld : false,
      extendedMinutes: queueState.extendedMinutes,
    }
  );

  const queueTokens = sessionApts
    .filter((a) => a.status === 'CONFIRMED')
    .map((a) => {
      const m = queueMetrics.get(a.id);
      return {
        id: a.id,
        patientName: a.patient?.name || 'Patient',
        serialNumber: m?.serialNumber ?? 1,
        isActive: m?.isMyTurn || false,
        isHeld: m?.isHeld || false,
      };
    })
    .sort((a, b) => a.serialNumber - b.serialNumber);

  return {
    ok: true as const,
    user,
    appointment,
    isDoctor,
    isPatient,
    guestRecord,
    guests,
    access,
    queueInfo: myQueue || null,
    queueTokens,
    extendedMinutes: queueState.extendedMinutes,
  };
}

function buildParticipantsList(
  appointment: {
    patientId: string;
    doctorPeerId: string | null;
    patientPeerId: string | null;
    patient?: { id: string; name: string } | null;
    doctor?: { userId: string; specialization: string; user: { name: string } } | null;
  },
  guests: Awaited<ReturnType<typeof getConsultGuests>>,
  currentUserId: string,
  canJoin: boolean
) {
  const doctorUserId = appointment.doctor?.userId || '';
  return [
    {
      userId: doctorUserId,
      peerId: canJoin ? appointment.doctorPeerId || null : null,
      name: appointment.doctor?.user?.name ? `Dr. ${appointment.doctor.user.name.replace(/^Dr\.\s*/i, '')}` : 'Doctor',
      roleLabel: appointment.doctor?.specialization || 'Attending Doctor',
      roleTag: 'DOCTOR' as const,
      isSelf: currentUserId === doctorUserId,
    },
    {
      userId: appointment.patientId,
      peerId: canJoin ? appointment.patientPeerId || null : null,
      name: appointment.patient?.name || 'Patient',
      roleLabel: 'Patient',
      roleTag: 'PATIENT' as const,
      isSelf: currentUserId === appointment.patientId,
    },
    ...guests.map((g) => ({
      userId: g.userId,
      peerId: canJoin ? g.peerId || null : null,
      name: g.guestRole === 'DOCTOR' ? `Dr. ${g.guestName.replace(/^Dr\.\s*/i, '')}` : g.guestName,
      roleLabel: g.roleTag === 'SPECIALIST' ? g.specialtyLabel : 'Patient Relative',
      roleTag: g.roleTag,
      isSelf: currentUserId === g.userId,
    })),
  ].filter((p) => Boolean(p.userId));
}

export async function GET(
  req: Request,
  context: { params: { appointmentId: string } }
) {
  try {
    const auth = await authorizeParticipant(context.params.appointmentId);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { user, appointment, isDoctor, isPatient, guestRecord, guests, access, queueInfo, queueTokens, extendedMinutes } = auth;
    const { searchParams } = new URL(req.url);
    const includeBrief = (isDoctor || guestRecord?.roleTag === 'SPECIALIST') && searchParams.get('includeBrief') === '1';
    const includeAppointment = searchParams.get('includeAppointment') === '1';

    const patientBrief = includeBrief
      ? await buildAppointmentPatientBrief(appointment.id, appointment.patientId, appointment.familyMemberId)
      : undefined;

    const otherPeerId = isDoctor ? appointment.patientPeerId : appointment.doctorPeerId;
    const participants = buildParticipantsList(appointment, guests, user.id, access.canJoin);

    return NextResponse.json({
      doctorPeerId: access.canJoin ? appointment.doctorPeerId : null,
      patientPeerId: access.canJoin ? appointment.patientPeerId : null,
      otherPeerId: access.canJoin ? otherPeerId || null : null,
      participants,
      guests,
      participantRole: isDoctor
        ? 'DOCTOR'
        : isPatient
          ? 'PATIENT'
          : guestRecord?.roleTag || 'RELATIVE',
      messages: parseChatMessages(appointment.consultChatJson),
      access,
      queueInfo,
      queueTokens: isDoctor ? queueTokens : undefined,
      extendedMinutes,
      patientBrief,
      appointment: includeAppointment ? appointment : undefined,
    });
  } catch (err) {
    console.error('Consult signal GET error:', err);
    return NextResponse.json({ error: 'Failed to load consultation signal' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: { appointmentId: string } }
) {
  try {
    const auth = await authorizeParticipant(context.params.appointmentId);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { user, appointment, isDoctor, isPatient, guestRecord, access } = auth;
    const body = await req.json().catch(() => ({}));

    if (!access.canJoin && body.clearPeerId !== true) {
      return NextResponse.json({ error: access.message, access }, { status: 403 });
    }

    const updateData: {
      doctorPeerId?: string | null;
      patientPeerId?: string | null;
      consultChatJson?: string;
    } = {};

    if (body.clearPeerId === true) {
      if (isDoctor) updateData.doctorPeerId = null;
      else if (isPatient) updateData.patientPeerId = null;
      else if (guestRecord) await updateConsultGuestPeer(appointment.id, user.id, null);
    } else if (typeof body.peerId === 'string' && body.peerId.trim().length > 0 && body.peerId.length <= 120) {
      if (isDoctor) updateData.doctorPeerId = body.peerId.trim();
      else if (isPatient) updateData.patientPeerId = body.peerId.trim();
      else if (guestRecord) await updateConsultGuestPeer(appointment.id, user.id, body.peerId.trim());
    }

    let messages = parseChatMessages(appointment.consultChatJson);
    if (
      body.message &&
      typeof body.message === 'object' &&
      typeof body.message.text === 'string' &&
      body.message.text.trim().length > 0
    ) {
      const msgId =
        typeof body.message.id === 'string' && body.message.id.length <= 100
          ? body.message.id
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      if (!messages.some((m) => m.id === msgId)) {
        const displayName = guestRecord
          ? guestRecord.roleTag === 'SPECIALIST'
            ? `Dr. ${user.name.replace(/^Dr\.\s*/i, '')} (Specialist)`
            : `${user.name} (Relative)`
          : user.name;
        const nextMsg: StoredConsultMessage = {
          id: msgId,
          senderId: user.id,
          senderName: displayName,
          senderRole: isDoctor || guestRecord?.roleTag === 'SPECIALIST' ? 'DOCTOR' : 'PATIENT',
          text: body.message.text.trim().slice(0, 2000),
          time:
            typeof body.message.time === 'string' && body.message.time.length <= 32
              ? body.message.time
              : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        messages = [...messages, nextMsg].slice(-100);
        updateData.consultChatJson = JSON.stringify(messages);
      }
    }

    const updated =
      Object.keys(updateData).length > 0
        ? await prisma.appointment.update({
            where: { id: appointment.id },
            data: updateData,
            select: {
              patientId: true,
              doctorPeerId: true,
              patientPeerId: true,
              consultChatJson: true,
              patient: { select: { id: true, name: true } },
              doctor: { select: { userId: true, specialization: true, user: { select: { name: true } } } },
            },
          })
        : appointment;

    const latestGuests = await getConsultGuests(appointment.id);
    const otherPeerId = isDoctor ? updated.patientPeerId : updated.doctorPeerId;
    const participants = buildParticipantsList(updated, latestGuests, user.id, access.canJoin);

    return NextResponse.json({
      doctorPeerId: access.canJoin ? updated.doctorPeerId : null,
      patientPeerId: access.canJoin ? updated.patientPeerId : null,
      otherPeerId: access.canJoin ? otherPeerId || null : null,
      participants,
      guests: latestGuests,
      messages: parseChatMessages(updated.consultChatJson),
      access,
    });
  } catch (err) {
    console.error('Consult signal POST error:', err);
    return NextResponse.json({ error: 'Failed to update consultation signal' }, { status: 500 });
  }
}
