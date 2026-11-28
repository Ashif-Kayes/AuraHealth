import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { randomUUID } from 'crypto';

// Helper to ensure MedicalIdCard table exists in SQLite
async function ensureTable() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MedicalIdCard" (
      "id" TEXT PRIMARY KEY,
      "userId" TEXT UNIQUE NOT NULL,
      "bloodGroup" TEXT DEFAULT 'O+',
      "dateOfBirth" TEXT DEFAULT '1998-05-14',
      "gender" TEXT DEFAULT 'Male',
      "weight" TEXT DEFAULT '68 kg',
      "height" TEXT DEFAULT '5 ft 8 in',
      "allergies" TEXT DEFAULT 'Penicillin (Mild hives), Dust allergy',
      "chronicConditions" TEXT DEFAULT 'Hypertension (Controlled)',
      "currentMedications" TEXT DEFAULT 'Ace 500mg (as needed)',
      "emergencyNotes" TEXT DEFAULT 'In emergency: Check blood pressure first. Allergic to Penicillin.',
      "organDonor" INTEGER DEFAULT 1,
      "primaryContactName" TEXT DEFAULT 'Sharif Barman',
      "primaryContactRelation" TEXT DEFAULT 'Brother / Guardian',
      "primaryContactPhone" TEXT DEFAULT '+880 1712-345678',
      "secondaryContactName" TEXT DEFAULT 'Kayes Ahmed',
      "secondaryContactRelation" TEXT DEFAULT 'Friend',
      "secondaryContactPhone" TEXT DEFAULT '+880 1721-945460',
      "hospitalPreference" TEXT DEFAULT 'Dhaka Medical College Hospital / Square Hospital',
      "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export async function GET(req: Request) {
  try {
    await ensureTable();
    const { searchParams } = new URL(req.url);
    const publicUserId = searchParams.get('userId');

    // Scenario A: Public Emergency Scan Request (First Responder / Bystander)
    if (publicUserId) {
      const targetUser = await prisma.user.findUnique({
        where: { id: publicUserId },
        select: {
          id: true,
          name: true,
          phone: true,
          role: true,
          emergencyContacts: {
            where: { isPrimary: true },
            take: 2,
          },
        },
      });

      if (!targetUser) {
        return NextResponse.json({ error: 'Patient emergency record not found' }, { status: 404 });
      }

      const rows: any = await prisma.$queryRawUnsafe(
        `SELECT * FROM "MedicalIdCard" WHERE "userId" = ? LIMIT 1`,
        publicUserId
      );

      const card = rows && rows.length > 0 ? {
        ...rows[0],
        organDonor: Boolean(rows[0].organDonor),
      } : {
        bloodGroup: 'O+',
        dateOfBirth: '1998-05-14',
        gender: 'Male',
        weight: '68 kg',
        height: '5 ft 8 in',
        allergies: 'Penicillin (Mild hives), Dust allergy',
        chronicConditions: 'Hypertension (Controlled)',
        currentMedications: 'Ace 500mg (as needed)',
        emergencyNotes: 'In emergency: Check blood pressure first. Allergic to Penicillin.',
        organDonor: true,
        primaryContactName: targetUser.emergencyContacts[0]?.name || 'Sharif Barman',
        primaryContactRelation: targetUser.emergencyContacts[0]?.relationship || 'Brother / Guardian',
        primaryContactPhone: targetUser.emergencyContacts[0]?.phone || '+880 1712-345678',
        secondaryContactName: 'Kayes Ahmed',
        secondaryContactRelation: 'Friend',
        secondaryContactPhone: '+880 1721-945460',
        hospitalPreference: 'Dhaka Medical College Hospital / Square Hospital',
      };

      return NextResponse.json({
        isPublicEmergencyView: true,
        patient: {
          id: targetUser.id,
          name: targetUser.name,
          phone: targetUser.phone,
        },
        card,
      });
    }

    // Scenario B: Authenticated Patient Request
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const rows: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM "MedicalIdCard" WHERE "userId" = ? LIMIT 1`,
      user.id
    );

    let card = null;

    if (rows && rows.length > 0) {
      card = {
        ...rows[0],
        organDonor: Boolean(rows[0].organDonor),
      };
    } else {
      // Seed default card for user
      const primaryContact = await prisma.emergencyContact.findFirst({
        where: { userId: user.id, isPrimary: true },
      });

      const cardId = randomUUID();
      const bloodGroup = 'O+';
      const dateOfBirth = '1998-05-14';
      const gender = 'Male';
      const weight = '68 kg';
      const height = '5 ft 8 in';
      const allergies = 'Penicillin (Mild hives), Dust allergy';
      const chronicConditions = 'Hypertension (Controlled)';
      const currentMedications = 'Ace 500mg (as needed)';
      const emergencyNotes = 'In emergency: Check blood pressure first. Allergic to Penicillin.';
      const organDonor = 1;
      const primaryContactName = primaryContact?.name || 'Sharif Barman';
      const primaryContactRelation = primaryContact?.relationship || 'Brother / Guardian';
      const primaryContactPhone = primaryContact?.phone || '+880 1712-345678';
      const secondaryContactName = 'Kayes Ahmed';
      const secondaryContactRelation = 'Friend';
      const secondaryContactPhone = '+880 1721-945460';
      const hospitalPreference = 'Dhaka Medical College Hospital / Square Hospital';

      await prisma.$executeRawUnsafe(
        `INSERT INTO "MedicalIdCard" (
          "id", "userId", "bloodGroup", "dateOfBirth", "gender", "weight", "height",
          "allergies", "chronicConditions", "currentMedications", "emergencyNotes",
          "organDonor", "primaryContactName", "primaryContactRelation", "primaryContactPhone",
          "secondaryContactName", "secondaryContactRelation", "secondaryContactPhone",
          "hospitalPreference"
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        cardId, user.id, bloodGroup, dateOfBirth, gender, weight, height,
        allergies, chronicConditions, currentMedications, emergencyNotes,
        organDonor, primaryContactName, primaryContactRelation, primaryContactPhone,
        secondaryContactName, secondaryContactRelation, secondaryContactPhone,
        hospitalPreference
      );

      card = {
        id: cardId,
        userId: user.id,
        bloodGroup,
        dateOfBirth,
        gender,
        weight,
        height,
        allergies,
        chronicConditions,
        currentMedications,
        emergencyNotes,
        organDonor: true,
        primaryContactName,
        primaryContactRelation,
        primaryContactPhone,
        secondaryContactName,
        secondaryContactRelation,
        secondaryContactPhone,
        hospitalPreference,
      };
    }

    // Helper to get network IP and tunnel for mobile QR scanning
    let localIp = '127.0.0.1';
    try {
      const os = require('os');
      const ifaces = os.networkInterfaces();
      for (const dev in ifaces) {
        ifaces[dev]?.forEach((details: any) => {
          if (details.family === 'IPv4' && !details.internal) {
            localIp = details.address;
          }
        });
      }
    } catch (e) {}

    let tunnelUrl = '';
    try {
      const fs = require('fs');
      const path = require('path');
      const tunnelFile = path.join(process.cwd(), '.tunnel_url');
      if (fs.existsSync(tunnelFile)) {
        tunnelUrl = fs.readFileSync(tunnelFile, 'utf8').trim();
      }
    } catch (e) {}

    const networkUrls = {
      tunnel: tunnelUrl || 'https://brilliant-citation-genetic-portions.trycloudflare.com',
      localWifi: `http://${localIp}:3000`,
      recommended: tunnelUrl || `http://${localIp}:3000`,
    };

    return NextResponse.json({
      card,
      networkUrls,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (error: any) {
    console.error('Fetch medical ID error:', error);
    return NextResponse.json({ error: error?.message || 'Failed to retrieve Medical ID Card' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    await ensureTable();
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      bloodGroup = 'O+',
      dateOfBirth = '1998-05-14',
      gender = 'Male',
      weight = '68 kg',
      height = '5 ft 8 in',
      allergies = 'Penicillin (Mild hives), Dust allergy',
      chronicConditions = 'Hypertension (Controlled)',
      currentMedications = 'Ace 500mg (as needed)',
      emergencyNotes = 'In emergency: Check blood pressure first. Allergic to Penicillin.',
      organDonor = true,
      primaryContactName = 'Sharif Barman',
      primaryContactRelation = 'Brother / Guardian',
      primaryContactPhone = '+880 1712-345678',
      secondaryContactName = 'Kayes Ahmed',
      secondaryContactRelation = 'Friend',
      secondaryContactPhone = '+880 1721-945460',
      hospitalPreference = 'Dhaka Medical College Hospital / Square Hospital',
    } = body;

    const existing: any = await prisma.$queryRawUnsafe(
      `SELECT "id" FROM "MedicalIdCard" WHERE "userId" = ? LIMIT 1`,
      user.id
    );

    const organVal = organDonor ? 1 : 0;

    if (existing && existing.length > 0) {
      await prisma.$executeRawUnsafe(
        `UPDATE "MedicalIdCard" SET
          "bloodGroup" = ?,
          "dateOfBirth" = ?,
          "gender" = ?,
          "weight" = ?,
          "height" = ?,
          "allergies" = ?,
          "chronicConditions" = ?,
          "currentMedications" = ?,
          "emergencyNotes" = ?,
          "organDonor" = ?,
          "primaryContactName" = ?,
          "primaryContactRelation" = ?,
          "primaryContactPhone" = ?,
          "secondaryContactName" = ?,
          "secondaryContactRelation" = ?,
          "secondaryContactPhone" = ?,
          "hospitalPreference" = ?,
          "updatedAt" = CURRENT_TIMESTAMP
        WHERE "userId" = ?`,
        bloodGroup, dateOfBirth, gender, weight, height,
        allergies, chronicConditions, currentMedications, emergencyNotes,
        organVal, primaryContactName, primaryContactRelation, primaryContactPhone,
        secondaryContactName, secondaryContactRelation, secondaryContactPhone,
        hospitalPreference, user.id
      );
    } else {
      const cardId = randomUUID();
      await prisma.$executeRawUnsafe(
        `INSERT INTO "MedicalIdCard" (
          "id", "userId", "bloodGroup", "dateOfBirth", "gender", "weight", "height",
          "allergies", "chronicConditions", "currentMedications", "emergencyNotes",
          "organDonor", "primaryContactName", "primaryContactRelation", "primaryContactPhone",
          "secondaryContactName", "secondaryContactRelation", "secondaryContactPhone",
          "hospitalPreference"
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        cardId, user.id, bloodGroup, dateOfBirth, gender, weight, height,
        allergies, chronicConditions, currentMedications, emergencyNotes,
        organVal, primaryContactName, primaryContactRelation, primaryContactPhone,
        secondaryContactName, secondaryContactRelation, secondaryContactPhone,
        hospitalPreference
      );
    }

    const updatedRows: any = await prisma.$queryRawUnsafe(
      `SELECT * FROM "MedicalIdCard" WHERE "userId" = ? LIMIT 1`,
      user.id
    );

    const card = updatedRows && updatedRows.length > 0 ? {
      ...updatedRows[0],
      organDonor: Boolean(updatedRows[0].organDonor),
    } : null;

    return NextResponse.json({
      success: true,
      card,
      message: 'Medical ID Card successfully updated.',
    });
  } catch (error: any) {
    console.error('Update medical ID error:', error);
    return NextResponse.json({ error: error?.message || 'Failed to update Medical ID Card' }, { status: 500 });
  }
}
