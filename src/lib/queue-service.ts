import prisma from '@/lib/prisma';
import { getDoctorBookingSettings, parseSlotTokenLabel } from '@/lib/doctor-schedule';
import { AppointmentQueueInfo, PatientReviewPayload } from '@/lib/types';

export interface SessionQueueState {
  activeAppointmentId: string | null;
  calledAtIso: string | null;
  heldIds: string[];
  extendedMinutes: number;
}

export const DEFAULT_QUEUE_STATE: SessionQueueState = {
  activeAppointmentId: null,
  calledAtIso: null,
  heldIds: [],
  extendedMinutes: 0,
};

export function sessionQueueTitle(appointmentDate: string, baseSlot: string): string {
  return `${appointmentDate}|${baseSlot.trim()}`;
}

export function parseQueueStateJson(raw: string | null | undefined): SessionQueueState {
  if (!raw) return { ...DEFAULT_QUEUE_STATE };
  try {
    const parsed = JSON.parse(raw);
    return {
      activeAppointmentId: typeof parsed?.activeAppointmentId === 'string' ? parsed.activeAppointmentId : null,
      calledAtIso: typeof parsed?.calledAtIso === 'string' ? parsed.calledAtIso : null,
      heldIds: Array.isArray(parsed?.heldIds)
        ? parsed.heldIds.filter((id: unknown): id is string => typeof id === 'string')
        : [],
      extendedMinutes:
        typeof parsed?.extendedMinutes === 'number' && Number.isFinite(parsed.extendedMinutes)
          ? Math.max(0, Math.min(240, parsed.extendedMinutes))
          : 0,
    };
  } catch {
    return { ...DEFAULT_QUEUE_STATE };
  }
}

export async function getSessionQueueState(
  doctorUserId: string,
  appointmentDate: string,
  baseSlot: string
): Promise<SessionQueueState> {
  const title = sessionQueueTitle(appointmentDate, baseSlot);
  const doc = await prisma.medicalDocument.findFirst({
    where: {
      userId: doctorUserId,
      category: 'DOCTOR_SESSION_QUEUE',
      title,
    },
    select: { notes: true },
  });
  return parseQueueStateJson(doc?.notes);
}

export async function saveSessionQueueState(
  doctorUserId: string,
  appointmentDate: string,
  baseSlot: string,
  nextState: SessionQueueState
): Promise<void> {
  const title = sessionQueueTitle(appointmentDate, baseSlot);
  const serialized = JSON.stringify(nextState);
  const existing = await prisma.medicalDocument.findFirst({
    where: {
      userId: doctorUserId,
      category: 'DOCTOR_SESSION_QUEUE',
      title,
    },
    select: { id: true },
  });

  if (existing) {
    await prisma.medicalDocument.update({
      where: { id: existing.id },
      data: {
        notes: serialized,
        fileUrl: title,
        fileSize: serialized.length,
      },
    });
  } else {
    await prisma.medicalDocument.create({
      data: {
        userId: doctorUserId,
        title,
        category: 'DOCTOR_SESSION_QUEUE',
        fileUrl: title,
        fileType: 'application/json',
        fileSize: serialized.length,
        notes: serialized,
      },
    });
  }
}

export async function getSessionQueueStateMap(
  doctorUserIds: string[],
  titles: string[]
): Promise<Map<string, SessionQueueState>> {
  const map = new Map<string, SessionQueueState>();
  if (!doctorUserIds.length || !titles.length) return map;

  const docs = await prisma.medicalDocument.findMany({
    where: {
      userId: { in: Array.from(new Set(doctorUserIds)) },
      category: 'DOCTOR_SESSION_QUEUE',
      title: { in: Array.from(new Set(titles)) },
    },
    select: { userId: true, title: true, notes: true },
  });

  for (const d of docs) {
    map.set(`${d.userId}::${d.title}`, parseQueueStateJson(d.notes));
  }
  return map;
}

export interface MinimalQueueAppointment {
  id: string;
  appointmentDate: string;
  timeSlot: string;
  status: string;
  createdAt?: Date | string;
}

/**
 * Resolves live queue order, active serving appointment, patients ahead, and turn ownership
 * for every appointment belonging to a single `(doctorId, appointmentDate, baseSlot)` session.
 */
export function resolveSessionQueueMetrics(
  sessionAppointments: MinimalQueueAppointment[],
  queueState: SessionQueueState,
  doctorTimeSlotsJson?: string | null
): Map<string, AppointmentQueueInfo> {
  const settings = getDoctorBookingSettings(doctorTimeSlotsJson);
  const heldSet = new Set(queueState.heldIds);

  const normalized = sessionAppointments.map((apt) => {
    const parsed = parseSlotTokenLabel(apt.timeSlot);
    return {
      apt,
      baseSlot: parsed.baseSlot,
      serialNumber: parsed.serialNumber ?? 1,
    };
  });

  const confirmedRows = normalized
    .filter((item) => item.apt.status === 'CONFIRMED')
    .sort((a, b) => a.serialNumber - b.serialNumber);

  // Pick effective active appointment: explicit activeAppointmentId if still CONFIRMED,
  // otherwise lowest-serial non-held CONFIRMED appointment, or lowest-serial CONFIRMED.
  let effectiveActive = confirmedRows.find((r) => r.apt.id === queueState.activeAppointmentId) || null;
  if (!effectiveActive) {
    effectiveActive = confirmedRows.find((r) => !heldSet.has(r.apt.id)) || confirmedRows[0] || null;
  }

  const activeAppointmentId = effectiveActive ? effectiveActive.apt.id : null;
  const nowServingSerial = effectiveActive ? effectiveActive.serialNumber : null;

  // Ordered waiting line excluding currently held unless active
  const waitingOrder = confirmedRows.filter((r) => r.apt.id === activeAppointmentId || !heldSet.has(r.apt.id));
  const activeIdx = effectiveActive ? waitingOrder.findIndex((r) => r.apt.id === effectiveActive!.apt.id) : -1;

  const result = new Map<string, AppointmentQueueInfo>();
  for (const item of normalized) {
    const isMyTurn = Boolean(activeAppointmentId && item.apt.id === activeAppointmentId && item.apt.status === 'CONFIRMED');
    const isHeld = heldSet.has(item.apt.id) && !isMyTurn;
    let patientsAhead = 0;

    if (item.apt.status === 'CONFIRMED' && !isMyTurn && effectiveActive) {
      if (isHeld) {
        patientsAhead = waitingOrder.length;
      } else {
        const myIdx = waitingOrder.findIndex((r) => r.apt.id === item.apt.id);
        if (myIdx !== -1 && activeIdx !== -1) {
          patientsAhead = myIdx > activeIdx ? myIdx - activeIdx : 1;
        }
      }
    } else if (item.apt.status === 'PENDING') {
      patientsAhead = waitingOrder.length;
    }

    result.set(item.apt.id, {
      baseSlot: item.baseSlot,
      serialNumber: item.serialNumber,
      nowServingSerial,
      activeAppointmentId,
      patientsAhead,
      totalInQueue: confirmedRows.length,
      isMyTurn,
      isHeld,
      extendedMinutes: queueState.extendedMinutes,
      maxPerSlot: settings.maxPerSlot,
    });
  }

  return result;
}

/**
 * Re-numbers all active (PENDING/CONFIRMED) appointments in a `(doctorId, appointmentDate, baseSlot)`
 * session sequentially `#1, #2, ..., #N` so removing, cancelling, or rescheduling automatically shifts
 * subsequent patients forward. If `moveToEndId` is provided, that appointment is moved to the end (`#N`).
 */
export async function recompactSessionTokens(options: {
  doctorId: string;
  doctorUserId?: string;
  appointmentDate: string;
  baseSlot: string;
  moveToEndId?: string;
  removedId?: string;
}): Promise<{ serialById: Map<string, number>; newSlotById: Map<string, string> }> {
  const { doctorId, appointmentDate, baseSlot, moveToEndId, removedId } = options;
  let { doctorUserId } = options;

  const sameDayRows = await prisma.appointment.findMany({
    where: {
      doctorId,
      appointmentDate,
    },
    select: {
      id: true,
      timeSlot: true,
      status: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  const activeRows = sameDayRows
    .filter(
      (r) =>
        (r.status === 'PENDING' || r.status === 'CONFIRMED') &&
        parseSlotTokenLabel(r.timeSlot).baseSlot === baseSlot
    )
    .sort((a, b) => {
      const sa = parseSlotTokenLabel(a.timeSlot).serialNumber ?? 9999;
      const sb = parseSlotTokenLabel(b.timeSlot).serialNumber ?? 9999;
      if (sa !== sb) return sa - sb;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

  let ordered = activeRows;
  if (moveToEndId) {
    const moved = activeRows.find((r) => r.id === moveToEndId);
    if (moved) {
      ordered = [...activeRows.filter((r) => r.id !== moveToEndId), moved];
    }
  }

  const serialById = new Map<string, number>();
  const newSlotById = new Map<string, string>();
  const targetSlotsNeeded = new Set<string>();

  ordered.forEach((row, idx) => {
    const serial = idx + 1;
    const targetSlot = `${baseSlot} #${serial}`;
    serialById.set(row.id, serial);
    newSlotById.set(row.id, targetSlot);
    targetSlotsNeeded.add(targetSlot);
  });

  const rowsToChange = ordered.filter((row) => row.timeSlot !== newSlotById.get(row.id));

  // If any COMPLETED/inactive row still holds one of the compacted target strings, append (Done-xxxx)
  // so it preserves history while freeing the [doctorId, appointmentDate, timeSlot] unique constraint.
  const blockingInactive = sameDayRows.filter(
    (r) =>
      r.status !== 'PENDING' &&
      r.status !== 'CONFIRMED' &&
      targetSlotsNeeded.has(r.timeSlot)
  );

  if (rowsToChange.length > 0 || blockingInactive.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const blk of blockingInactive) {
        await tx.appointment.update({
          where: { id: blk.id },
          data: { timeSlot: `${blk.timeSlot} (Done-${blk.id.slice(0, 4)})` },
        });
      }
      for (const row of rowsToChange) {
        await tx.appointment.update({
          where: { id: row.id },
          data: { timeSlot: `${baseSlot} #__tmp_${row.id.slice(0, 8)}` },
        });
      }
      for (const row of rowsToChange) {
        const finalSlot = newSlotById.get(row.id)!;
        await tx.appointment.update({
          where: { id: row.id },
          data: { timeSlot: finalSlot },
        });
      }
    });
  }

  if (!doctorUserId) {
    const doc = await prisma.doctorProfile.findUnique({
      where: { id: doctorId },
      select: { userId: true },
    });
    doctorUserId = doc?.userId;
  }

  if (doctorUserId) {
    const state = await getSessionQueueState(doctorUserId, appointmentDate, baseSlot);
    const excludeId = removedId || moveToEndId;
    const nextHeld = state.heldIds.filter((id) => id !== removedId && id !== moveToEndId);
    const confirmedOrdered = ordered.filter((r) => r.status === 'CONFIRMED');
    let nextActive = state.activeAppointmentId;

    const activeStillConfirmed = Boolean(
      nextActive && nextActive !== excludeId && confirmedOrdered.some((r) => r.id === nextActive)
    );
    if (!activeStillConfirmed) {
      const nextCandidate =
        confirmedOrdered.find((r) => r.id !== moveToEndId && !nextHeld.includes(r.id)) ||
        confirmedOrdered.find((r) => !nextHeld.includes(r.id)) ||
        confirmedOrdered[0] ||
        null;
      nextActive = nextCandidate ? nextCandidate.id : null;
    }

    const heldChanged = nextHeld.length !== state.heldIds.length;
    const activeChanged = nextActive !== state.activeAppointmentId;
    if (heldChanged || activeChanged) {
      await saveSessionQueueState(doctorUserId, appointmentDate, baseSlot, {
        ...state,
        activeAppointmentId: nextActive,
        calledAtIso: activeChanged ? new Date().toISOString() : state.calledAtIso,
        heldIds: nextHeld,
      });
    }
  }

  return { serialById, newSlotById };
}

export async function buildAppointmentPatientBrief(
  appointmentId: string,
  patientId: string,
  familyMemberId?: string | null
): Promise<PatientReviewPayload | null> {
  const [patient, card, nid, familyMember, submittedDocs, priorPrescriptions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: patientId },
      select: { id: true, name: true, email: true, phone: true, avatar: true },
    }),
    prisma.medicalIdCard.findUnique({ where: { userId: patientId } }),
    prisma.medicalDocument.findFirst({
      where: { userId: patientId, category: 'PATIENT_NID' },
      orderBy: { createdAt: 'desc' },
    }),
    familyMemberId
      ? prisma.familyMember.findUnique({
          where: { id: familyMemberId },
          select: { name: true, relationship: true, bloodGroup: true, allergies: true, chronicConditions: true },
        })
      : null,
    prisma.medicalDocument.findMany({
      where: {
        notes: appointmentId,
        category: { in: ['APPOINTMENT_RX_LINK', 'APPOINTMENT_ATTACHMENT'] },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.prescription.findMany({
      where: { patientId },
      include: {
        doctor: { select: { id: true, specialization: true, user: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  if (!patient) return null;

  const linkedRxIds = new Set(
    submittedDocs.filter((d) => d.category === 'APPOINTMENT_RX_LINK').map((d) => d.fileUrl)
  );
  const selectedOrRecentRx =
    linkedRxIds.size > 0 ? priorPrescriptions.filter((r) => linkedRxIds.has(r.id)) : priorPrescriptions.slice(0, 5);

  const safeAvatar = !patient.avatar
    ? null
    : /^https?:\/\//i.test(patient.avatar)
      ? patient.avatar
      : `/api/avatar/${patient.id}?v=${patient.avatar.length}`;

  return {
    name: familyMember ? `${familyMember.name} (${familyMember.relationship})` : patient.name,
    email: patient.email,
    phone: patient.phone,
    avatar: safeAvatar,
    dateOfBirth: card?.dateOfBirth || null,
    gender: card?.gender || null,
    bloodGroup: familyMember?.bloodGroup || card?.bloodGroup || null,
    weight: card?.weight || null,
    height: card?.height || null,
    allergies: familyMember?.allergies || card?.allergies || null,
    chronicConditions: familyMember?.chronicConditions || card?.chronicConditions || null,
    currentMedications: card?.currentMedications || null,
    emergencyNotes: card?.emergencyNotes || null,
    address: nid?.notes || null,
    nidNumber: nid?.title && nid.title !== 'National ID' ? nid.title : null,
    nidDocUrl: nid?.fileUrl || null,
    nidFileType: nid?.fileType || null,
    priorPrescriptions: selectedOrRecentRx as unknown as PatientReviewPayload['priorPrescriptions'],
  };
}
