import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { currentClinicDate, isDoctorOnLeave, isSlotBookableAtTime, parseDoctorSchedule, weekDayForDate } from '@/lib/doctor-schedule';
import { resolveOwnedFamilyMemberId } from '@/lib/family-server';
import { isHeicImageDataUrl, normalizeBrowserImageDataUrl } from '@/lib/image-normalize';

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

      const enriched = await Promise.all(
        appointments.map(async (apt) => {
          const isPending = apt.status === 'PENDING';
          if (!isPending) {
            return {
              ...apt,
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

      return NextResponse.json({ appointments: enriched });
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

    return NextResponse.json({
      appointments: appointments.map((apt) => ({
        ...apt,
        submittedDocs: (docsByApt.get(apt.id) || []).map((d) => ({
          id: d.id,
          title: d.title,
          category: d.category,
          fileUrl: '',
          fileType: d.fileType,
          createdAt: d.createdAt,
        })),
      })),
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
    if (!schedule[appointmentDay].includes(timeSlot.trim())) {
      return NextResponse.json(
        { error: `That time is not available on ${appointmentDay}. Please choose an available slot.` },
        { status: 400 }
      );
    }
    if (!isSlotBookableAtTime(appointmentDate, timeSlot)) {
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

    // Check for duplicate booking slot atomically
    const existingBooking = await prisma.appointment.findFirst({
      where: {
        doctorId,
        appointmentDate,
        timeSlot: timeSlot.trim(),
        status: { in: ['CONFIRMED', 'PENDING'] },
      },
    });

    if (existingBooking) {
      await prisma.auditLog.create({
        data: {
          action: 'APPOINTMENT_SLOT_CONFLICT',
          actorRole: user.role,
          details: `Booking collision for Doctor ID ${doctorId} on ${appointmentDate} at ${timeSlot} by User ${user.id}.`,
        },
      });

      return NextResponse.json(
        { error: 'This time slot has already been booked. Please choose another available slot.' },
        { status: 409 }
      );
    }

    const meetingRoomId = `aura-room-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const appointment = await prisma.appointment.create({
      data: {
        patientId: user.id,
        familyMemberId: resolvedFamily.familyMemberId,
        doctorId,
        appointmentDate,
        timeSlot: timeSlot.trim(),
        status: 'PENDING',
        consultationType,
        consultationFee: doctor.consultationFee,
        isPaid: true,
        problemDescription: typeof problemDescription === 'string' && problemDescription.trim().slice(0, 2000) || 'Online Medical Consultation',
        meetingRoomId,
      },
      include: {
        doctor: {
          include: {
            user: { select: { name: true, avatar: true } },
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
        action: 'APPOINTMENT_REQUEST_SENT',
        actorRole: user.role,
        details: `Patient ${user.name} sent request ${appointment.id} to Doctor ${doctor.user.name} for ${appointmentDate} ${timeSlot}.`,
      },
    });

    return NextResponse.json({
      success: true,
      appointment,
      message: 'Appointment request sent to the doctor for review.',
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
      body.action === 'CONFIRM' || body.action === 'DECLINE' || body.action === 'CANCEL'
        ? body.action
        : null;
    if (!appointmentId || !action) {
      return NextResponse.json(
        { error: 'appointmentId and action (CONFIRM/DECLINE/CANCEL) are required.' },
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

    // Doctor Confirm / Decline for Pending requests
    if (user.role !== 'DOCTOR' || !user.doctorProfile) {
      return NextResponse.json({ error: 'Only doctors can confirm or decline requests.' }, { status: 403 });
    }

    if (existing.doctorId !== user.doctorProfile.id) {
      return NextResponse.json({ error: 'Appointment request not found.' }, { status: 404 });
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
