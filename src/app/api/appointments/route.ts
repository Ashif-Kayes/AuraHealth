import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import {
  currentClinicDate,
  getDoctorBookingSettings,
  isDoctorOnLeave,
  isSlotBookableAtTime,
  parseDoctorSchedule,
  parseSlotTokenLabel,
  weekDayForDate,
} from '@/lib/doctor-schedule';
import { resolveOwnedFamilyMemberId } from '@/lib/family-server';
import { isHeicImageDataUrl, normalizeBrowserImageDataUrl } from '@/lib/image-normalize';
import {
  buildAppointmentPatientBrief,
  DEFAULT_QUEUE_STATE,
  getSessionQueueState,
  getSessionQueueStateMap,
  recompactSessionTokens,
  resolveSessionQueueMetrics,
  sessionQueueTitle,
} from '@/lib/queue-service';
import { CONSULT_INVITE_CATEGORY, getUserConsultInvites } from '@/lib/consult-invites';
import { AppointmentQueueInfo } from '@/lib/types';

async function fetchInvitedConsultsForUser(userId: string) {
  const invites = await getUserConsultInvites(userId);
  if (invites.length === 0) return [];
  const aptIds = Array.from(new Set(invites.map((i) => i.appointmentId)));
  const apts = await prisma.appointment.findMany({
    where: {
      id: { in: aptIds },
      status: { in: ['PENDING', 'CONFIRMED'] },
    },
    include: {
      patient: { select: { id: true, name: true } },
      doctor: {
        select: {
          id: true,
          userId: true,
          specialization: true,
          department: true,
          hospital: true,
          timeSlots: true,
          user: { select: { name: true } },
        },
      },
    },
  });
  const aptById = new Map(apts.map((a) => [a.id, a]));
  return invites
    .map((inv) => {
      const apt = aptById.get(inv.appointmentId);
      if (!apt) return null;
      return {
        appointmentId: inv.appointmentId,
        roleTag: inv.roleTag,
        invitedByName: inv.invitedByName,
        specialtyLabel: inv.specialtyLabel,
        appointment: apt,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
}

async function attachQueueMetricsToAppointments<
  T extends {
    id: string;
    doctorId: string;
    appointmentDate: string;
    timeSlot: string;
    status: string;
    doctor?: { userId?: string; timeSlots?: string | null };
  },
>(rows: T[]): Promise<Map<string, AppointmentQueueInfo>> {
  const result = new Map<string, AppointmentQueueInfo>();
  const activeRows = rows.filter((r) => r.status === 'PENDING' || r.status === 'CONFIRMED');
  if (activeRows.length === 0) return result;

  const uniquePairs = new Map<string, { doctorId: string; appointmentDate: string }>();
  const doctorUserIds: string[] = [];
  const queueTitles: string[] = [];
  const docTimeSlotsByDocId = new Map<string, string | null | undefined>();
  const docUserIdByDocId = new Map<string, string>();

  for (const r of activeRows) {
    uniquePairs.set(`${r.doctorId}::${r.appointmentDate}`, {
      doctorId: r.doctorId,
      appointmentDate: r.appointmentDate,
    });
    if (r.doctor?.timeSlots !== undefined) docTimeSlotsByDocId.set(r.doctorId, r.doctor.timeSlots);
    if (r.doctor?.userId) {
      docUserIdByDocId.set(r.doctorId, r.doctor.userId);
      doctorUserIds.push(r.doctor.userId);
    }
    const { baseSlot } = parseSlotTokenLabel(r.timeSlot);
    if (baseSlot) queueTitles.push(sessionQueueTitle(r.appointmentDate, baseSlot));
  }

  const pairClauses = Array.from(uniquePairs.values());
  const missingDocIds = Array.from(new Set(activeRows.map((r) => r.doctorId))).filter(
    (id) => !docUserIdByDocId.has(id)
  );

  const [siblingApts, missingDocs] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        OR: pairClauses.map((p) => ({
          doctorId: p.doctorId,
          appointmentDate: p.appointmentDate,
          status: { in: ['PENDING', 'CONFIRMED'] },
        })),
      },
      select: {
        id: true,
        doctorId: true,
        appointmentDate: true,
        timeSlot: true,
        status: true,
        createdAt: true,
      },
    }),
    missingDocIds.length
      ? prisma.doctorProfile.findMany({
          where: { id: { in: missingDocIds } },
          select: { id: true, userId: true, timeSlots: true },
        })
      : [],
  ]);

  for (const d of missingDocs) {
    docUserIdByDocId.set(d.id, d.userId);
    doctorUserIds.push(d.userId);
    if (!docTimeSlotsByDocId.has(d.id)) docTimeSlotsByDocId.set(d.id, d.timeSlots);
  }

  const queueStateMap = await getSessionQueueStateMap(doctorUserIds, queueTitles);

  const grouped = new Map<string, typeof siblingApts>();
  for (const s of siblingApts) {
    const { baseSlot } = parseSlotTokenLabel(s.timeSlot);
    const key = `${s.doctorId}::${s.appointmentDate}::${baseSlot}`;
    const list = grouped.get(key) || [];
    list.push(s);
    grouped.set(key, list);
  }

  for (const [key, groupRows] of Array.from(grouped.entries())) {
    const [doctorId, appointmentDate, baseSlot] = key.split('::');
    const doctorUserId = docUserIdByDocId.get(doctorId) || '';
    const title = sessionQueueTitle(appointmentDate, baseSlot);

    // Self-heal token gaps (e.g. Token #1 removed/completed -> #2 becomes #1, #3 becomes #2)
    const sortedActive = [...groupRows].sort((a, b) => {
      const sa = parseSlotTokenLabel(a.timeSlot).serialNumber ?? 9999;
      const sb = parseSlotTokenLabel(b.timeSlot).serialNumber ?? 9999;
      if (sa !== sb) return sa - sb;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
    const hasGapOrUnnumbered = sortedActive.some(
      (r, idx) => r.timeSlot !== `${baseSlot} #${idx + 1}`
    );

    if (hasGapOrUnnumbered && baseSlot) {
      const { newSlotById } = await recompactSessionTokens({
        doctorId,
        doctorUserId,
        appointmentDate,
        baseSlot,
      });
      for (const s of groupRows) {
        const healed = newSlotById.get(s.id);
        if (healed) s.timeSlot = healed;
      }
      for (const r of rows) {
        const healed = newSlotById.get(r.id);
        if (healed) r.timeSlot = healed;
      }
    }

    const state =
      hasGapOrUnnumbered && doctorUserId
        ? await getSessionQueueState(doctorUserId, appointmentDate, baseSlot)
        : queueStateMap.get(`${doctorUserId}::${title}`) || DEFAULT_QUEUE_STATE;
    const metrics = resolveSessionQueueMetrics(groupRows, state, docTimeSlotsByDocId.get(doctorId));
    metrics.forEach((info, aptId) => result.set(aptId, info));
  }

  return result;
}

export const dynamic = 'force-dynamic';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidAttachmentDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /^data:(image\/[a-z0-9.+-]+|application\/pdf);base64,/i.test(trimmed) ||
    isHeicImageDataUrl(trimmed) ||
    /^https?:\/\/\S+$/i.test(trimmed)
  );
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const rawFamilyMemberId = searchParams.get('familyMemberId');
    const summaryOnly = searchParams.get('summary') === '1';
    const reviewId = searchParams.get('reviewId');

    if (reviewId && user.role === 'DOCTOR' && user.doctorProfile) {
      const apt = await prisma.appointment.findUnique({
        where: { id: reviewId },
        select: { id: true, doctorId: true, patientId: true, familyMemberId: true },
      });
      if (!apt || apt.doctorId !== user.doctorProfile.id) {
        return NextResponse.json({ error: 'Appointment not found.' }, { status: 404 });
      }
      const [patientReview, submittedDocs] = await Promise.all([
        buildAppointmentPatientBrief(apt.id, apt.patientId, apt.familyMemberId),
        prisma.medicalDocument.findMany({
          where: {
            notes: apt.id,
            category: { in: ['APPOINTMENT_RX_LINK', 'APPOINTMENT_ATTACHMENT'] },
          },
          orderBy: { createdAt: 'asc' },
        }),
      ]);
      return NextResponse.json({
        patientReview,
        submittedDocs: submittedDocs.map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
          fileUrl: d.fileUrl,
          fileType: d.fileType,
          createdAt: d.createdAt,
        })),
      });
    }

    if (summaryOnly) {
      const whereSummary =
        user.role === 'DOCTOR' && user.doctorProfile
          ? { doctorId: user.doctorProfile.id }
          : { patientId: user.id };
      const rows = await prisma.appointment.findMany({
        where: whereSummary,
        select: { status: true },
      });
      return NextResponse.json({
        summary: {
          pending: rows.filter((r) => r.status === 'PENDING').length,
          accepted: rows.filter((r) => r.status === 'CONFIRMED').length,
          declined: rows.filter((r) => r.status === 'CANCELLED').length,
          total: rows.length,
        },
      });
    }

    if (user.role === 'DOCTOR' && user.doctorProfile) {
      const appointments = await prisma.appointment.findMany({
        where: { doctorId: user.doctorProfile.id },
        include: {
          patient: {
            select: { id: true, name: true, email: true, phone: true, avatar: true },
          },
          doctor: {
            select: {
              id: true,
              userId: true,
              specialization: true,
              timeSlots: true,
              availableDays: true,
              user: { select: { name: true } },
            },
          },
          familyMember: {
            select: {
              id: true,
              name: true,
              relationship: true,
              age: true,
              bloodGroup: true,
              allergies: true,
              chronicConditions: true,
            },
          },
          prescription: true,
        },
        orderBy: [{ appointmentDate: 'desc' }, { createdAt: 'desc' }],
      });

      const pendingApts = appointments.filter((a) => a.status === 'PENDING');
      const pendingAptIds = pendingApts.map((a) => a.id);
      const pendingPatientIds = Array.from(new Set(pendingApts.map((a) => a.patientId)));

      const [submittedDocs, medicalCards, nidDocs, priorPrescriptions] = await Promise.all([
        pendingAptIds.length
          ? prisma.medicalDocument.findMany({
              where: {
                notes: { in: pendingAptIds },
                category: { in: ['APPOINTMENT_RX_LINK', 'APPOINTMENT_ATTACHMENT'] },
              },
              orderBy: { createdAt: 'asc' },
            })
          : [],
        pendingPatientIds.length
          ? prisma.medicalIdCard.findMany({
              where: { userId: { in: pendingPatientIds } },
            })
          : [],
        pendingPatientIds.length
          ? prisma.medicalDocument.findMany({
              where: { userId: { in: pendingPatientIds }, category: 'PATIENT_NID' },
              orderBy: { createdAt: 'desc' },
            })
          : [],
        pendingPatientIds.length
          ? prisma.prescription.findMany({
              where: { patientId: { in: pendingPatientIds } },
              include: {
                doctor: { select: { id: true, specialization: true, user: { select: { name: true } } } },
              },
              orderBy: { createdAt: 'desc' },
            })
          : [],
      ]);

      const docsByApt = new Map<string, typeof submittedDocs>();
      for (const doc of submittedDocs) {
        if (!doc.notes) continue;
        const list = docsByApt.get(doc.notes) || [];
        list.push(doc);
        docsByApt.set(doc.notes, list);
      }

      const cardByPatient = new Map(medicalCards.map((c) => [c.userId, c]));
      const nidByPatient = new Map<string, (typeof nidDocs)[number]>();
      for (const nid of nidDocs) {
        if (!nidByPatient.has(nid.userId)) nidByPatient.set(nid.userId, nid);
      }
      const rxByPatient = new Map<string, typeof priorPrescriptions>();
      for (const rx of priorPrescriptions) {
        const list = rxByPatient.get(rx.patientId) || [];
        list.push(rx);
        rxByPatient.set(rx.patientId, list);
      }

      const safeAvatarCache = new Map<string, string | null>();
      const safeNidCache = new Map<string, { url: string | null; type: string | null }>();

      const queueMap = await attachQueueMetricsToAppointments(appointments);

      const enriched = await Promise.all(
        appointments.map(async (apt) => {
          const queueInfo = queueMap.get(apt.id);
          const isPending = apt.status === 'PENDING';
          if (!isPending) {
            return {
              ...apt,
              queueInfo,
              patient: {
                ...apt.patient,
                avatar: null,
              },
              submittedDocs: [],
              patientReview: undefined,
            };
          }

          const card = cardByPatient.get(apt.patientId);
          const nid = nidByPatient.get(apt.patientId);
          const aptDocs = docsByApt.get(apt.id) || [];
          const rxAll = rxByPatient.get(apt.patientId) || [];

          const linkedRxIds = new Set(
            aptDocs.filter((d) => d.category === 'APPOINTMENT_RX_LINK').map((d) => d.fileUrl)
          );
          const selectedOrRecentRx =
            linkedRxIds.size > 0 ? rxAll.filter((r) => linkedRxIds.has(r.id)) : rxAll.slice(0, 5);

          let safeAvatar = safeAvatarCache.get(apt.patientId);
          if (safeAvatar === undefined) {
            const rawPatAvatar = apt.patient.avatar || null;
            if (!rawPatAvatar) {
              safeAvatar = null;
            } else if (/^https?:\/\//i.test(rawPatAvatar)) {
              safeAvatar = rawPatAvatar;
            } else {
              safeAvatar = `/api/avatar/${apt.patientId}?v=${rawPatAvatar.length}`;
            }
            safeAvatarCache.set(apt.patientId, safeAvatar);
          }

          let safeNid = safeNidCache.get(apt.patientId);
          if (!safeNid) {
            let url = nid?.fileUrl || null;
            let type = nid?.fileType || null;
            if (url && isHeicImageDataUrl(url)) {
              url = await normalizeBrowserImageDataUrl(url);
              type = 'image/jpeg';
            }
            safeNid = { url, type };
            safeNidCache.set(apt.patientId, safeNid);
          }

          return {
            ...apt,
            queueInfo,
            patient: {
              ...apt.patient,
              avatar: safeAvatar,
            },
            submittedDocs: aptDocs.map((d) => ({
              id: d.id,
              title: d.title,
              category: d.category,
              fileUrl: d.fileUrl,
              fileType: d.fileType,
              createdAt: d.createdAt,
            })),
            patientReview: {
              name: apt.patient.name,
              email: apt.patient.email,
              phone: apt.patient.phone,
              avatar: safeAvatar,
              dateOfBirth: card?.dateOfBirth || null,
              gender: card?.gender || null,
              bloodGroup: apt.familyMember?.bloodGroup || card?.bloodGroup || null,
              weight: card?.weight || null,
              height: card?.height || null,
              allergies: apt.familyMember?.allergies || card?.allergies || null,
              chronicConditions: apt.familyMember?.chronicConditions || card?.chronicConditions || null,
              currentMedications: card?.currentMedications || null,
              emergencyNotes: card?.emergencyNotes || null,
              address: nid?.notes || null,
              nidNumber: nid?.title && nid.title !== 'National ID' ? nid.title : null,
              nidDocUrl: safeNid.url,
              nidFileType: safeNid.type,
              priorPrescriptions: selectedOrRecentRx,
            },
          };
        })
      );

      const invitedConsults = await fetchInvitedConsultsForUser(user.id);
      return NextResponse.json({ appointments: enriched, invitedConsults });
    }

    const whereClause: Prisma.AppointmentWhereInput = { patientId: user.id };
    if (rawFamilyMemberId !== null) {
      const resolved = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
      if (!resolved.ok) {
        return NextResponse.json({ error: resolved.error }, { status: resolved.status });
      }
      whereClause.familyMemberId = resolved.familyMemberId;
    }

    const appointments = await prisma.appointment.findMany({
      where: whereClause,
      include: {
        doctor: {
          select: {
            id: true,
            userId: true,
            specialization: true,
            department: true,
            hospital: true,
            consultationFee: true,
            timeSlots: true,
            availableDays: true,
            user: {
              select: { name: true },
            },
          },
        },
        familyMember: {
          select: {
            id: true,
            name: true,
            relationship: true,
            age: true,
            bloodGroup: true,
            allergies: true,
            chronicConditions: true,
          },
        },
        prescription: {
          select: { id: true, diagnosis: true, createdAt: true },
        },
      },
      orderBy: [{ appointmentDate: 'desc' }, { createdAt: 'desc' }],
    });

    const patientAptIds = appointments.map((a) => a.id);
    const patientSubmittedDocs = patientAptIds.length
      ? await prisma.medicalDocument.findMany({
          where: {
            userId: user.id,
            notes: { in: patientAptIds },
            category: { in: ['APPOINTMENT_RX_LINK', 'APPOINTMENT_ATTACHMENT'] },
          },
          select: {
            id: true,
            notes: true,
            title: true,
            category: true,
            fileType: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'asc' },
        })
      : [];

    const docsByApt = new Map<string, typeof patientSubmittedDocs>();
    for (const doc of patientSubmittedDocs) {
      if (!doc.notes) continue;
      const list = docsByApt.get(doc.notes) || [];
      list.push(doc);
      docsByApt.set(doc.notes, list);
    }

    const [patientQueueMap, invitedConsults] = await Promise.all([
      attachQueueMetricsToAppointments(appointments),
      fetchInvitedConsultsForUser(user.id),
    ]);

    return NextResponse.json({
      appointments: appointments.map((apt) => ({
        ...apt,
        queueInfo: patientQueueMap.get(apt.id),
        submittedDocs: (docsByApt.get(apt.id) || []).map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
          fileUrl: '',
          fileType: d.fileType,
          createdAt: d.createdAt,
        })),
      })),
      invitedConsults,
    });
  } catch (error: unknown) {
    console.error('Fetch appointments error:', error);
    return NextResponse.json({ error: 'Failed to retrieve appointments' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }
    if (user.role !== 'PATIENT') {
      return NextResponse.json({ error: 'Only patients can book appointments.' }, { status: 403 });
    }

    const body: unknown = await req.json();
    if (!isRecord(body)) return NextResponse.json({ error: 'Invalid booking request.' }, { status: 400 });
    const doctorId = body.doctorId;
    const appointmentDate = body.appointmentDate;
    const timeSlot = body.timeSlot;
    const problemDescription = body.problemDescription;
    const consultationType = body.consultationType ?? 'VIDEO';
    const rawFamilyMemberId = typeof body.familyMemberId === 'string' ? body.familyMemberId : null;
    const rawRxIds = Array.isArray(body.submittedPrescriptionIds)
      ? body.submittedPrescriptionIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    const rawAttachments = Array.isArray(body.submittedAttachments) ? body.submittedAttachments : [];

    const resolvedFamily = await resolveOwnedFamilyMemberId(user.id, rawFamilyMemberId);
    if (!resolvedFamily.ok) {
      return NextResponse.json({ error: resolvedFamily.error }, { status: resolvedFamily.status });
    }

    if (typeof doctorId !== 'string' || !doctorId || typeof appointmentDate !== 'string' || typeof timeSlot !== 'string' || !timeSlot.trim()) {
      return NextResponse.json(
        { error: 'Doctor ID, appointment date, and time slot are required.' },
        { status: 400 }
      );
    }
    if ((consultationType !== 'VIDEO' && consultationType !== 'IN_PERSON') || (problemDescription !== undefined && problemDescription !== null && typeof problemDescription !== 'string')) {
      return NextResponse.json({ error: 'Invalid consultation details.' }, { status: 400 });
    }

    // Verify doctor exists and is VERIFIED
    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: doctorId },
      include: { user: true },
    });

    if (!doctor || doctor.verificationStatus !== 'VERIFIED') {
      return NextResponse.json(
        { error: 'Selected doctor is not available for booking.' },
        { status: 400 }
      );
    }

    const appointmentDay = weekDayForDate(appointmentDate);
    if (!appointmentDay) {
      return NextResponse.json({ error: 'Enter a valid appointment date.' }, { status: 400 });
    }
    if (appointmentDate < currentClinicDate()) {
      return NextResponse.json({ error: 'Appointments cannot be booked for a past date.' }, { status: 400 });
    }
    if (isDoctorOnLeave(doctor.timeSlots)) {
      return NextResponse.json(
        { error: 'This doctor has temporarily paused bookings (On Leave). Please choose another date or doctor.' },
        { status: 400 }
      );
    }
    const schedule = parseDoctorSchedule(doctor.timeSlots, doctor.availableDays);
    const { baseSlot } = parseSlotTokenLabel(timeSlot);
    if (!schedule[appointmentDay].includes(baseSlot)) {
      return NextResponse.json(
        { error: `That time is not available on ${appointmentDay}. Please choose an available slot.` },
        { status: 400 }
      );
    }
    if (!isSlotBookableAtTime(appointmentDate, baseSlot, new Date(), doctor.timeSlots)) {
      return NextResponse.json(
        { error: 'That time slot has already ended. Please choose an upcoming time slot.' },
        { status: 400 }
      );
    }

    // Prevent doctor from booking with themselves
    if (doctor.userId === user.id) {
      return NextResponse.json(
        { error: 'You cannot book an appointment with yourself.' },
        { status: 400 }
      );
    }

    // Multi-patient Serial Queue assignment inside session window (`baseSlot #serial`)
    const settings = getDoctorBookingSettings(doctor.timeSlots);
    const dayAppointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate,
        status: { in: ['CONFIRMED', 'PENDING', 'COMPLETED'] },
      },
      select: { id: true, appointmentDate: true, timeSlot: true, status: true, createdAt: true },
    });

    const sessionAppointments = dayAppointments.filter(
      (a) => parseSlotTokenLabel(a.timeSlot).baseSlot === baseSlot
    );
    if (sessionAppointments.length >= settings.maxPerSlot) {
      await prisma.auditLog.create({
        data: {
          action: 'APPOINTMENT_SLOT_CONFLICT',
          actorRole: user.role,
          details: `Session full (${settings.maxPerSlot}/${settings.maxPerSlot}) for Doctor ID ${doctorId} on ${appointmentDate} at ${baseSlot} by User ${user.id}.`,
        },
      });

      return NextResponse.json(
        {
          error: `This ${baseSlot} session is full (${settings.maxPerSlot}/${settings.maxPerSlot} tokens booked). Please choose another time or date.`,
        },
        { status: 409 }
      );
    }

    const usedSerials = new Set(
      sessionAppointments.map((a) => parseSlotTokenLabel(a.timeSlot).serialNumber ?? 1)
    );
    let assignedSerial = 1;
    while (usedSerials.has(assignedSerial) && assignedSerial <= settings.maxPerSlot + 5) {
      assignedSerial++;
    }

    const storedSlot = `${baseSlot} #${assignedSerial}`;
    const initialStatus = settings.bookingMode === 'AUTO' ? 'CONFIRMED' : 'PENDING';
    const meetingRoomId = `aura-room-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const appointment = await prisma.appointment.create({
      data: {
        patientId: user.id,
        familyMemberId: resolvedFamily.familyMemberId,
        doctorId,
        appointmentDate,
        timeSlot: storedSlot,
        status: initialStatus,
        consultationType,
        consultationFee: doctor.consultationFee,
        isPaid: true,
        problemDescription: typeof problemDescription === 'string' && problemDescription.trim().slice(0, 2000) || 'Online Medical Consultation',
        meetingRoomId,
      },
      include: {
        doctor: {
          select: {
            id: true,
            userId: true,
            specialization: true,
            hospital: true,
            timeSlots: true,
            availableDays: true,
            user: { select: { name: true } },
          },
        },
        familyMember: {
          select: {
            id: true,
            name: true,
            relationship: true,
            age: true,
            bloodGroup: true,
          },
        },
      },
    });

    // Attach patient's selected existing AuraHealth prescriptions
    if (rawRxIds.length > 0) {
      const ownedRx = await prisma.prescription.findMany({
        where: { id: { in: rawRxIds }, patientId: user.id },
        select: { id: true, diagnosis: true },
      });
      for (const rx of ownedRx) {
        await prisma.medicalDocument.create({
          data: {
            userId: user.id,
            familyMemberId: resolvedFamily.familyMemberId,
            title: rx.diagnosis,
            category: 'APPOINTMENT_RX_LINK',
            fileUrl: rx.id,
            fileType: 'aura/prescription-id',
            fileSize: 0,
            notes: appointment.id,
          },
        });
      }
    }

    // Attach uploaded prior external prescriptions / medical reports
    for (const item of rawAttachments.slice(0, 6)) {
      if (!isRecord(item) || !isValidAttachmentDataUrl(item.fileUrl)) continue;
      const normalized = await normalizeBrowserImageDataUrl(item.fileUrl.trim());
      const mimeMatch = normalized.match(/^data:([^;]+);base64,/i);
      const fileType =
        mimeMatch ? mimeMatch[1].toLowerCase() : typeof item.fileType === 'string' ? item.fileType : 'image/jpeg';
      const title =
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 120)
          : 'Prior Prescription';
      await prisma.medicalDocument.create({
        data: {
          userId: user.id,
          familyMemberId: resolvedFamily.familyMemberId,
          title,
          category: 'APPOINTMENT_ATTACHMENT',
          fileUrl: normalized,
          fileType,
          fileSize: normalized.length,
          notes: appointment.id,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        action: initialStatus === 'CONFIRMED' ? 'APPOINTMENT_CONFIRMED_AUTO' : 'APPOINTMENT_REQUEST_SENT',
        actorRole: user.role,
        details: `Patient ${user.name} booked ${appointment.id} with Doctor ${doctor.user.name} for ${appointmentDate} ${storedSlot} (${initialStatus}).`,
      },
    });

    const qState = await getSessionQueueState(doctor.userId, appointmentDate, baseSlot);
    const qMetrics = resolveSessionQueueMetrics(
      [...sessionAppointments, { id: appointment.id, appointmentDate, timeSlot: storedSlot, status: initialStatus }],
      qState,
      doctor.timeSlots
    );

    return NextResponse.json({
      success: true,
      appointment: {
        ...appointment,
        queueInfo: qMetrics.get(appointment.id),
      },
      bookingMode: settings.bookingMode,
      serialNumber: assignedSerial,
      message:
        initialStatus === 'CONFIRMED'
          ? `Confirmed! Your Token is #${assignedSerial} for ${baseSlot}.`
          : `Request sent (Token #${assignedSerial} reserved while awaiting doctor review).`,
    });
  } catch (error: unknown) {
    console.error('Book appointment error:', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: 'Slot conflict: This slot was just reserved by another patient.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to create appointment request' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body: unknown = await req.json();
    if (!isRecord(body)) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });

    const appointmentId = typeof body.appointmentId === 'string' ? body.appointmentId : '';
    const action =
      body.action === 'CONFIRM' ||
      body.action === 'DECLINE' ||
      body.action === 'CANCEL' ||
      body.action === 'RESCHEDULE'
        ? body.action
        : null;
    if (!appointmentId || !action) {
      return NextResponse.json(
        { error: 'appointmentId and action (CONFIRM/DECLINE/CANCEL/RESCHEDULE) are required.' },
        { status: 400 }
      );
    }

    const existing = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { id: true, doctorId: true, status: true, timeSlot: true, appointmentDate: true, patientId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Appointment not found.' }, { status: 404 });
    }

    // Patient self-cancellation for Pending or Confirmed bookings
    if (action === 'CANCEL') {
      if (user.role !== 'PATIENT' || existing.patientId !== user.id) {
        return NextResponse.json({ error: 'Only the patient can cancel this booking.' }, { status: 403 });
      }
      if (existing.status !== 'PENDING' && existing.status !== 'CONFIRMED') {
        return NextResponse.json(
          { error: `Cannot cancel an appointment already in ${existing.status} state.` },
          { status: 400 }
        );
      }

      const updated = await prisma.appointment.update({
        where: { id: existing.id },
        data: {
          status: 'CANCELLED',
          timeSlot: `${existing.timeSlot} (Cancelled-${existing.id.slice(0, 4)})`,
        },
      });

      const { baseSlot } = parseSlotTokenLabel(existing.timeSlot);
      if (baseSlot) {
        await recompactSessionTokens({
          doctorId: existing.doctorId,
          appointmentDate: existing.appointmentDate,
          baseSlot,
          removedId: existing.id,
        });
      }

      await prisma.auditLog.create({
        data: {
          action: 'APPOINTMENT_CANCELLED_BY_PATIENT',
          actorRole: 'PATIENT',
          details: `Patient ${user.name} cancelled appointment ${existing.id} for ${existing.appointmentDate} ${existing.timeSlot}.`,
        },
      });

      return NextResponse.json({
        success: true,
        appointment: updated,
        message: 'Booking cancelled and slot released.',
      });
    }

    // Doctor actions (Confirm / Decline / Reschedule)
    if (user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only doctors can manage requests.' }, { status: 403 });
    }

    if (existing.doctorId !== user.doctorProfile.id) {
      return NextResponse.json({ error: 'Appointment request not found.' }, { status: 404 });
    }

    // Doctor Reschedule: push patient's token to LAST in the slot queue & advance all remaining patients by 1
    if (action === 'RESCHEDULE') {
      if (existing.status !== 'PENDING' && existing.status !== 'CONFIRMED') {
        return NextResponse.json(
          { error: `Cannot reschedule an appointment in ${existing.status} state.` },
          { status: 400 }
        );
      }

      const { baseSlot } = parseSlotTokenLabel(existing.timeSlot);
      if (!baseSlot) {
        return NextResponse.json({ error: 'Invalid time slot for rescheduling.' }, { status: 400 });
      }

      const { serialById, newSlotById } = await recompactSessionTokens({
        doctorId: existing.doctorId,
        doctorUserId: user.id,
        appointmentDate: existing.appointmentDate,
        baseSlot,
        moveToEndId: existing.id,
      });

      const newSerial = serialById.get(existing.id) ?? 1;
      const newTimeSlot = newSlotById.get(existing.id) ?? existing.timeSlot;

      await prisma.auditLog.create({
        data: {
          action: 'APPOINTMENT_RESCHEDULED_TO_END',
          actorRole: 'DOCTOR',
          details: `Doctor ${user.name} rescheduled ${existing.id} (${existing.appointmentDate} ${baseSlot}) to last Token #${newSerial}.`,
        },
      });

      return NextResponse.json({
        success: true,
        newSerial,
        newTimeSlot,
        message: `Patient rescheduled to last position (Token #${newSerial}). Next patients shifted ahead.`,
      });
    }

    if (existing.status !== 'PENDING') {
      return NextResponse.json({ error: `Cannot ${action.toLowerCase()} an appointment already in ${existing.status} state.` }, { status: 400 });
    }

    const updated =
      action === 'CONFIRM'
        ? await prisma.appointment.update({
            where: { id: existing.id },
            data: { status: 'CONFIRMED' },
          })
        : await prisma.appointment.update({
            where: { id: existing.id },
            data: {
              status: 'CANCELLED',
              // Release unique [doctorId, appointmentDate, timeSlot] slot when declined
              timeSlot: `${existing.timeSlot} (Declined-${existing.id.slice(0, 4)})`,
            },
          });

    if (action === 'DECLINE') {
      const { baseSlot } = parseSlotTokenLabel(existing.timeSlot);
      if (baseSlot) {
        await recompactSessionTokens({
          doctorId: existing.doctorId,
          doctorUserId: user.id,
          appointmentDate: existing.appointmentDate,
          baseSlot,
          removedId: existing.id,
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        action: action === 'CONFIRM' ? 'APPOINTMENT_CONFIRMED_BY_DOCTOR' : 'APPOINTMENT_DECLINED_BY_DOCTOR',
        actorRole: 'DOCTOR',
        details: `Doctor ${user.name} ${action.toLowerCase()}ed appointment ${existing.id} for ${existing.appointmentDate} ${existing.timeSlot}.`,
      },
    });

    return NextResponse.json({
      success: true,
      appointment: updated,
      message: action === 'CONFIRM' ? 'Appointment confirmed!' : 'Appointment request declined.',
    });
  } catch (error) {
    console.error('Review appointment error:', error);
    return NextResponse.json({ error: 'Failed to process appointment request.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const clearCancelled = searchParams.get('clearCancelled') === '1';
    const appointmentId = searchParams.get('id') || '';

    if (clearCancelled) {
      if (user.role !== 'DOCTOR' || !user.doctorProfile) {
        return NextResponse.json({ error: 'Only doctors can clear cancelled appointments.' }, { status: 403 });
      }
      const cancelledRows = await prisma.appointment.findMany({
        where: { doctorId: user.doctorProfile.id, status: 'CANCELLED' },
        select: { id: true },
      });
      const ids = cancelledRows.map((r) => r.id);
      if (ids.length > 0) {
        await prisma.medicalDocument.deleteMany({
          where: {
            notes: { in: ids },
            category: { in: ['APPOINTMENT_RX_LINK', 'APPOINTMENT_ATTACHMENT'] },
          },
        });
        await prisma.appointment.deleteMany({ where: { id: { in: ids } } });
        await prisma.auditLog.create({
          data: {
            action: 'APPOINTMENTS_CLEARED_BY_DOCTOR',
            actorRole: 'DOCTOR',
            details: `Doctor ${user.name} cleared ${ids.length} cancelled/declined appointment(s).`,
          },
        });
      }
      return NextResponse.json({ success: true, removedCount: ids.length });
    }

    if (!appointmentId) {
      return NextResponse.json({ error: 'Appointment id is required.' }, { status: 400 });
    }

    const existing = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { id: true, doctorId: true, patientId: true, status: true, appointmentDate: true, timeSlot: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Appointment not found.' }, { status: 404 });
    }

    const isDoctorOwner = user.role === 'DOCTOR' && existing.doctorId === user.doctorProfile?.id;
    const isPatientOwnerCancelled =
      user.role === 'PATIENT' && existing.patientId === user.id && existing.status === 'CANCELLED';

    if (!isDoctorOwner && !isPatientOwnerCancelled) {
      return NextResponse.json({ error: 'You are not allowed to remove this appointment.' }, { status: 403 });
    }

    await Promise.all([
      prisma.medicalDocument.deleteMany({
        where: {
          notes: existing.id,
          category: { in: ['APPOINTMENT_RX_LINK', 'APPOINTMENT_ATTACHMENT'] },
        },
      }),
      prisma.medicalDocument.deleteMany({
        where: {
          fileUrl: existing.id,
          category: CONSULT_INVITE_CATEGORY,
        },
      }),
    ]);

    await prisma.appointment.delete({ where: { id: existing.id } });

    if (existing.status === 'PENDING' || existing.status === 'CONFIRMED') {
      const { baseSlot } = parseSlotTokenLabel(existing.timeSlot);
      if (baseSlot) {
        await recompactSessionTokens({
          doctorId: existing.doctorId,
          doctorUserId: isDoctorOwner ? user.id : undefined,
          appointmentDate: existing.appointmentDate,
          baseSlot,
          removedId: existing.id,
        });
      }
    }

    await prisma.auditLog.create({
      data: {
        action: isDoctorOwner ? 'APPOINTMENT_REMOVED_BY_DOCTOR' : 'APPOINTMENT_REMOVED_BY_PATIENT',
        actorRole: user.role,
        details: `${user.role} ${user.name} removed appointment ${existing.id} (${existing.appointmentDate} ${existing.timeSlot}, was ${existing.status}).`,
      },
    });

    return NextResponse.json({ success: true, removedId: existing.id });
  } catch (error) {
    console.error('Remove appointment error:', error);
    return NextResponse.json({ error: 'Failed to remove appointment.' }, { status: 500 });
  }
}
