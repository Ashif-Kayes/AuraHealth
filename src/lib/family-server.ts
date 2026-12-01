import prisma from '@/lib/prisma';

/**
 * Resolves a requested familyMemberId against the authenticated guardian user.
 * - Returns `null` when the request targets the primary user ("SELF" or omitted).
 * - Returns the verified `familyMemberId` string when owned by `guardianUserId`.
 * - Throws an Error with status 403/404 message if the member does not exist or belong to the user.
 */
export async function resolveOwnedFamilyMemberId(
  guardianUserId: string,
  rawFamilyMemberId: string | null | undefined
): Promise<{ ok: true; familyMemberId: string | null } | { ok: false; error: string; status: number }> {
  if (!rawFamilyMemberId || rawFamilyMemberId === 'SELF' || rawFamilyMemberId === 'null') {
    return { ok: true, familyMemberId: null };
  }

  const member = await prisma.familyMember.findFirst({
    where: { id: rawFamilyMemberId, guardianUserId },
    select: { id: true },
  });

  if (!member) {
    return { ok: false, error: 'Selected family member profile was not found.', status: 404 };
  }

  return { ok: true, familyMemberId: member.id };
}

const TIMING_END_HOUR_BD: Record<string, number> = {
  MORNING: 11,  // Due by 11:00 AM BD time
  NOON: 15,     // Due by 03:00 PM BD time
  EVENING: 19,  // Due by 07:00 PM BD time
  NIGHT: 23,    // Due by 11:00 PM BD time
};

/**
 * Computes today's medication adherence metrics in Asia/Dhaka (UTC+6) local time.
 */
export function computeDailyMedicationAdherence(
  medications: {
    id: string;
    medicineName: string;
    dosage: string;
    timing: string;
    timeString: string;
    isActive: boolean;
    lastTaken: Date | null;
  }[]
) {
  const nowUtc = Date.now();
  const dhakaOffsetMs = 6 * 60 * 60 * 1000;
  const nowDhaka = new Date(nowUtc + dhakaOffsetMs);
  const todayStr = nowDhaka.toISOString().slice(0, 10);
  const currentDhakaHour = nowDhaka.getUTCHours();

  const activeMeds = medications.filter((m) => m.isActive);
  let takenTodayCount = 0;
  const overdueMedications: {
    id: string;
    medicineName: string;
    dosage: string;
    timing: string;
    timeString: string;
  }[] = [];

  for (const med of activeMeds) {
    const takenToday = med.lastTaken
      ? new Date(med.lastTaken.getTime() + dhakaOffsetMs).toISOString().slice(0, 10) === todayStr
      : false;

    if (takenToday) {
      takenTodayCount++;
      continue;
    }

    const dueHour = TIMING_END_HOUR_BD[med.timing.toUpperCase()] ?? 21;
    if (currentDhakaHour >= dueHour || med.timing.toUpperCase() === 'MORNING') {
      overdueMedications.push({
        id: med.id,
        medicineName: med.medicineName,
        dosage: med.dosage,
        timing: med.timing,
        timeString: med.timeString,
      });
    }
  }

  return {
    activeMedications: activeMeds.length,
    takenTodayCount,
    pendingTodayCount: Math.max(0, activeMeds.length - takenTodayCount),
    overdueMedications,
  };
}
