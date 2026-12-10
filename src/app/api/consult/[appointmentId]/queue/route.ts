import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { parseSlotTokenLabel } from '@/lib/doctor-schedule';
import { getSessionQueueState, saveSessionQueueState } from '@/lib/queue-service';

export const dynamic = 'force-dynamic';

type QueueAction = 'COMPLETE_AND_NEXT' | 'HOLD_AND_NEXT' | 'CALL_TOKEN' | 'EXTEND_SESSION';

export async function POST(
  req: Request,
  context: { params: { appointmentId: string } }
) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user || user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only doctors can manage consultation queue.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body?.action as QueueAction | undefined;
    const targetAppointmentId =
      typeof body?.targetAppointmentId === 'string' ? body.targetAppointmentId : '';

    if (
      action !== 'COMPLETE_AND_NEXT' &&
      action !== 'HOLD_AND_NEXT' &&
      action !== 'CALL_TOKEN' &&
      action !== 'EXTEND_SESSION'
    ) {
      return NextResponse.json({ error: 'Invalid queue action.' }, { status: 400 });
    }

    const current = await prisma.appointment.findUnique({
      where: { id: context.params.appointmentId },
      select: {
        id: true,
        doctorId: true,
        appointmentDate: true,
        timeSlot: true,
        status: true,
      },
    });

    if (!current || current.doctorId !== user.doctorProfile.id) {
      return NextResponse.json({ error: 'Appointment not found.' }, { status: 404 });
    }

    const { baseSlot } = parseSlotTokenLabel(current.timeSlot);
    const queueState = await getSessionQueueState(user.id, current.appointmentDate, baseSlot);

    if (action === 'EXTEND_SESSION') {
      const nextExtended = Math.min(240, (queueState.extendedMinutes || 0) + 30);
      const nextState = {
        ...queueState,
        extendedMinutes: nextExtended,
      };
      await saveSessionQueueState(user.id, current.appointmentDate, baseSlot, nextState);
      return NextResponse.json({
        success: true,
        extendedMinutes: nextExtended,
        queueState: nextState,
        message: `Session extended (+30m, total +${nextExtended}m).`,
      });
    }

    const dayApts = await prisma.appointment.findMany({
      where: {
        doctorId: user.doctorProfile.id,
        appointmentDate: current.appointmentDate,
        status: 'CONFIRMED',
      },
      select: { id: true, timeSlot: true, createdAt: true },
    });

    const sessionConfirmed = dayApts
      .filter((a) => parseSlotTokenLabel(a.timeSlot).baseSlot === baseSlot)
      .sort(
        (a, b) =>
          (parseSlotTokenLabel(a.timeSlot).serialNumber ?? 1) -
          (parseSlotTokenLabel(b.timeSlot).serialNumber ?? 1)
      );

    if (action === 'CALL_TOKEN') {
      const chosenId = targetAppointmentId || current.id;
      const target = sessionConfirmed.find((a) => a.id === chosenId);
      if (!target) {
        return NextResponse.json({ error: 'Target patient token is not active in this session.' }, { status: 400 });
      }
      const nextState = {
        ...queueState,
        activeAppointmentId: target.id,
        calledAtIso: new Date().toISOString(),
        heldIds: queueState.heldIds.filter((id) => id !== target.id),
      };
      await saveSessionQueueState(user.id, current.appointmentDate, baseSlot, nextState);
      return NextResponse.json({
        success: true,
        nextAppointmentId: target.id,
        queueState: nextState,
      });
    }

    if (action === 'COMPLETE_AND_NEXT') {
      if (current.status === 'CONFIRMED') {
        await prisma.appointment.update({
          where: { id: current.id },
          data: { status: 'COMPLETED', doctorPeerId: null, patientPeerId: null },
        });
      }

      const remaining = sessionConfirmed.filter((a) => a.id !== current.id);
      const nextHeld = queueState.heldIds.filter((id) => id !== current.id);
      const heldSet = new Set(nextHeld);
      const nextCandidate = remaining.find((a) => !heldSet.has(a.id)) || remaining[0] || null;

      const nextState = {
        ...queueState,
        activeAppointmentId: nextCandidate ? nextCandidate.id : null,
        calledAtIso: nextCandidate ? new Date().toISOString() : null,
        heldIds: nextHeld,
      };
      await saveSessionQueueState(user.id, current.appointmentDate, baseSlot, nextState);

      await prisma.auditLog.create({
        data: {
          action: 'CONSULTATION_COMPLETED_AND_NEXT',
          actorRole: 'DOCTOR',
          details: `Doctor ${user.name} completed ${current.id}; next token: ${nextCandidate?.id || 'none'}.`,
        },
      });

      return NextResponse.json({
        success: true,
        completedId: current.id,
        nextAppointmentId: nextCandidate ? nextCandidate.id : null,
        queueState: nextState,
      });
    }

    // HOLD_AND_NEXT
    const heldSet = new Set(queueState.heldIds);
    heldSet.add(current.id);
    const remainingForCall = sessionConfirmed.filter((a) => !heldSet.has(a.id));
    const nextCandidate = remainingForCall[0] || null;

    const nextState = {
      ...queueState,
      activeAppointmentId: nextCandidate ? nextCandidate.id : null,
      calledAtIso: nextCandidate ? new Date().toISOString() : null,
      heldIds: Array.from(heldSet),
    };
    await saveSessionQueueState(user.id, current.appointmentDate, baseSlot, nextState);

    return NextResponse.json({
      success: true,
      heldId: current.id,
      nextAppointmentId: nextCandidate ? nextCandidate.id : null,
      queueState: nextState,
    });
  } catch (error) {
    console.error('Consultation queue action error:', error);
    return NextResponse.json({ error: 'Failed to update consultation queue.' }, { status: 500 });
  }
}
