export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { getConsultationAccessStatus } from '@/lib/doctor-schedule';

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
      doctorId: true,
      appointmentDate: true,
      timeSlot: true,
      status: true,
      doctorPeerId: true,
      patientPeerId: true,
      consultChatJson: true,
      doctor: {
        select: {
          timeSlots: true,
        },
      },
    },
  });

  if (!appointment) {
    return { ok: false as const, status: 404, error: 'Appointment not found' };
  }

  const isDoctor = user.role === 'DOCTOR' && user.doctorProfile?.id === appointment.doctorId;
  const isPatient = appointment.patientId === user.id;

  if (!isDoctor && !isPatient) {
    return { ok: false as const, status: 403, error: 'Forbidden' };
  }

  const access = getConsultationAccessStatus(
    appointment.appointmentDate,
    appointment.timeSlot,
    appointment.doctor?.timeSlots,
    appointment.status
  );

  return { ok: true as const, user, appointment, isDoctor, access };
}

export async function GET(
  _req: Request,
  context: { params: { appointmentId: string } }
) {
  try {
    const auth = await authorizeParticipant(context.params.appointmentId);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { appointment, isDoctor, access } = auth;
    const otherPeerId = isDoctor ? appointment.patientPeerId : appointment.doctorPeerId;

    return NextResponse.json({
      doctorPeerId: access.canJoin ? appointment.doctorPeerId : null,
      patientPeerId: access.canJoin ? appointment.patientPeerId : null,
      otherPeerId: access.canJoin ? otherPeerId || null : null,
      messages: parseChatMessages(appointment.consultChatJson),
      access,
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

    const { user, appointment, isDoctor, access } = auth;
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
      else updateData.patientPeerId = null;
    } else if (typeof body.peerId === 'string' && body.peerId.trim().length > 0 && body.peerId.length <= 120) {
      if (isDoctor) updateData.doctorPeerId = body.peerId.trim();
      else updateData.patientPeerId = body.peerId.trim();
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
        const nextMsg: StoredConsultMessage = {
          id: msgId,
          senderId: user.id,
          senderName: user.name,
          senderRole: isDoctor ? 'DOCTOR' : 'PATIENT',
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
              doctorPeerId: true,
              patientPeerId: true,
              consultChatJson: true,
            },
          })
        : appointment;

    const otherPeerId = isDoctor ? updated.patientPeerId : updated.doctorPeerId;

    return NextResponse.json({
      doctorPeerId: access.canJoin ? updated.doctorPeerId : null,
      patientPeerId: access.canJoin ? updated.patientPeerId : null,
      otherPeerId: access.canJoin ? otherPeerId || null : null,
      messages: parseChatMessages(updated.consultChatJson),
      access,
    });
  } catch (err) {
    console.error('Consult signal POST error:', err);
    return NextResponse.json({ error: 'Failed to update consultation signal' }, { status: 500 });
  }
}
