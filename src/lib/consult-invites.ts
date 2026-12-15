import prisma from '@/lib/prisma';

export type ConsultGuestRoleTag = 'RELATIVE' | 'SPECIALIST';

export interface ConsultGuestRecord {
  docId: string;
  userId: string;
  appointmentId: string;
  roleTag: ConsultGuestRoleTag;
  invitedByUserId: string;
  invitedByName: string;
  guestName: string;
  guestEmail: string;
  guestRole: 'PATIENT' | 'DOCTOR';
  specialtyLabel: string;
  peerId: string | null;
  lastSeenAt: string | null;
}

interface StoredInviteNotes {
  roleTag?: unknown;
  invitedByUserId?: unknown;
  invitedByName?: unknown;
  guestName?: unknown;
  guestEmail?: unknown;
  guestRole?: unknown;
  specialtyLabel?: unknown;
  peerId?: unknown;
  lastSeenAt?: unknown;
}

export const CONSULT_INVITE_CATEGORY = 'CONSULT_GUEST_INVITE';

function parseInviteNotes(raw: string | null | undefined, doc: {
  id: string;
  userId: string;
  title: string;
  fileUrl: string;
  doctorName: string | null;
  hospital: string | null;
}): ConsultGuestRecord {
  let parsed: StoredInviteNotes = {};
  if (raw) {
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') parsed = obj as StoredInviteNotes;
    } catch {}
  }

  const roleTag: ConsultGuestRoleTag =
    parsed.roleTag === 'SPECIALIST' || doc.title === 'SPECIALIST' ? 'SPECIALIST' : 'RELATIVE';

  return {
    docId: doc.id,
    userId: doc.userId,
    appointmentId: doc.fileUrl,
    roleTag,
    invitedByUserId: typeof parsed.invitedByUserId === 'string' ? parsed.invitedByUserId : '',
    invitedByName: typeof parsed.invitedByName === 'string' ? parsed.invitedByName : doc.doctorName || 'Participant',
    guestName: typeof parsed.guestName === 'string' ? parsed.guestName : 'Guest',
    guestEmail: typeof parsed.guestEmail === 'string' ? parsed.guestEmail : '',
    guestRole: parsed.guestRole === 'DOCTOR' ? 'DOCTOR' : 'PATIENT',
    specialtyLabel:
      typeof parsed.specialtyLabel === 'string'
        ? parsed.specialtyLabel
        : doc.hospital || (roleTag === 'SPECIALIST' ? 'Senior Specialist' : 'Patient Relative'),
    peerId: typeof parsed.peerId === 'string' && parsed.peerId.trim() ? parsed.peerId.trim() : null,
    lastSeenAt: typeof parsed.lastSeenAt === 'string' ? parsed.lastSeenAt : null,
  };
}

export async function getConsultGuests(appointmentId: string): Promise<ConsultGuestRecord[]> {
  const rows = await prisma.medicalDocument.findMany({
    where: {
      category: CONSULT_INVITE_CATEGORY,
      fileUrl: appointmentId,
    },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((r) => parseInviteNotes(r.notes, r));
}

export async function getUserConsultInvites(userId: string): Promise<ConsultGuestRecord[]> {
  const rows = await prisma.medicalDocument.findMany({
    where: {
      userId,
      category: CONSULT_INVITE_CATEGORY,
    },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map((r) => parseInviteNotes(r.notes, r));
}

export async function upsertConsultGuestInvite(input: {
  guestUserId: string;
  appointmentId: string;
  roleTag: ConsultGuestRoleTag;
  invitedByUserId: string;
  invitedByName: string;
  guestName: string;
  guestEmail: string;
  guestRole: 'PATIENT' | 'DOCTOR';
  specialtyLabel: string;
}): Promise<ConsultGuestRecord> {
  const existing = await prisma.medicalDocument.findFirst({
    where: {
      userId: input.guestUserId,
      category: CONSULT_INVITE_CATEGORY,
      fileUrl: input.appointmentId,
    },
  });

  const existingRecord = existing ? parseInviteNotes(existing.notes, existing) : null;
  const payload = {
    roleTag: input.roleTag,
    invitedByUserId: input.invitedByUserId,
    invitedByName: input.invitedByName,
    guestName: input.guestName,
    guestEmail: input.guestEmail,
    guestRole: input.guestRole,
    specialtyLabel: input.specialtyLabel,
    peerId: existingRecord?.peerId ?? null,
    lastSeenAt: existingRecord?.lastSeenAt ?? null,
  };
  const notes = JSON.stringify(payload);

  if (existing) {
    const updated = await prisma.medicalDocument.update({
      where: { id: existing.id },
      data: {
        title: input.roleTag,
        doctorName: input.invitedByName,
        hospital: input.specialtyLabel,
        fileSize: notes.length,
        notes,
      },
    });
    return parseInviteNotes(updated.notes, updated);
  }

  const created = await prisma.medicalDocument.create({
    data: {
      userId: input.guestUserId,
      title: input.roleTag,
      category: CONSULT_INVITE_CATEGORY,
      fileUrl: input.appointmentId,
      fileType: 'application/json',
      fileSize: notes.length,
      doctorName: input.invitedByName,
      hospital: input.specialtyLabel,
      notes,
    },
  });
  return parseInviteNotes(created.notes, created);
}

export async function updateConsultGuestPeer(
  appointmentId: string,
  guestUserId: string,
  peerId: string | null
): Promise<void> {
  const existing = await prisma.medicalDocument.findFirst({
    where: {
      userId: guestUserId,
      category: CONSULT_INVITE_CATEGORY,
      fileUrl: appointmentId,
    },
  });
  if (!existing) return;

  const current = parseInviteNotes(existing.notes, existing);
  const nextNotes = JSON.stringify({
    roleTag: current.roleTag,
    invitedByUserId: current.invitedByUserId,
    invitedByName: current.invitedByName,
    guestName: current.guestName,
    guestEmail: current.guestEmail,
    guestRole: current.guestRole,
    specialtyLabel: current.specialtyLabel,
    peerId,
    lastSeenAt: new Date().toISOString(),
  });

  await prisma.medicalDocument.update({
    where: { id: existing.id },
    data: {
      notes: nextNotes,
      fileSize: nextNotes.length,
    },
  });
}

export async function removeConsultGuestInvite(appointmentId: string, guestUserId: string): Promise<void> {
  await prisma.medicalDocument.deleteMany({
    where: {
      userId: guestUserId,
      category: CONSULT_INVITE_CATEGORY,
      fileUrl: appointmentId,
    },
  });
}
