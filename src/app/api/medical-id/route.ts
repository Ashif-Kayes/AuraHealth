export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

const DEFAULT_CARD_DATA = {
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
  primaryContactName: 'Sharif Barman',
  primaryContactRelation: 'Brother / Guardian',
  primaryContactPhone: '+880 1712-345678',
  secondaryContactName: 'Kayes Ahmed',
  secondaryContactRelation: 'Friend',
  secondaryContactPhone: '+880 1721-945460',
  hospitalPreference: 'Dhaka Medical College Hospital / Square Hospital',
};

export async function GET(req: Request) {
  try {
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
          medicalIdCard: true,
          emergencyContacts: {
            where: { isPrimary: true },
            take: 2,
          },
        },
      });

      if (!targetUser) {
        return NextResponse.json({ error: 'Patient emergency record not found' }, { status: 404 });
      }

      const card = targetUser.medicalIdCard ?? {
        ...DEFAULT_CARD_DATA,
        primaryContactName: targetUser.emergencyContacts[0]?.name || DEFAULT_CARD_DATA.primaryContactName,
        primaryContactRelation:
          targetUser.emergencyContacts[0]?.relationship || DEFAULT_CARD_DATA.primaryContactRelation,
        primaryContactPhone: targetUser.emergencyContacts[0]?.phone || DEFAULT_CARD_DATA.primaryContactPhone,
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
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    let card = await prisma.medicalIdCard.findUnique({
      where: { userId: user.id },
    });

    if (!card) {
      const primaryContact = await prisma.emergencyContact.findFirst({
        where: { userId: user.id, isPrimary: true },
      });

      card = await prisma.medicalIdCard.create({
        data: {
          userId: user.id,
          ...DEFAULT_CARD_DATA,
          primaryContactName: primaryContact?.name || DEFAULT_CARD_DATA.primaryContactName,
          primaryContactRelation: primaryContact?.relationship || DEFAULT_CARD_DATA.primaryContactRelation,
          primaryContactPhone: primaryContact?.phone || DEFAULT_CARD_DATA.primaryContactPhone,
        },
      });
    }

    // Build dynamic origin URL for QR sharing in both cloud and local environments
    const originUrl = new URL(req.url).origin;

    return NextResponse.json({
      card,
      networkUrls: {
        tunnel: originUrl,
        localWifi: originUrl,
        recommended: originUrl,
      },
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
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const payload = {
      bloodGroup: body.bloodGroup ?? DEFAULT_CARD_DATA.bloodGroup,
      dateOfBirth: body.dateOfBirth ?? DEFAULT_CARD_DATA.dateOfBirth,
      gender: body.gender ?? DEFAULT_CARD_DATA.gender,
      weight: body.weight ?? DEFAULT_CARD_DATA.weight,
      height: body.height ?? DEFAULT_CARD_DATA.height,
      allergies: body.allergies ?? DEFAULT_CARD_DATA.allergies,
      chronicConditions: body.chronicConditions ?? DEFAULT_CARD_DATA.chronicConditions,
      currentMedications: body.currentMedications ?? DEFAULT_CARD_DATA.currentMedications,
      emergencyNotes: body.emergencyNotes ?? DEFAULT_CARD_DATA.emergencyNotes,
      organDonor: body.organDonor !== undefined ? Boolean(body.organDonor) : true,
      primaryContactName: body.primaryContactName ?? DEFAULT_CARD_DATA.primaryContactName,
      primaryContactRelation: body.primaryContactRelation ?? DEFAULT_CARD_DATA.primaryContactRelation,
      primaryContactPhone: body.primaryContactPhone ?? DEFAULT_CARD_DATA.primaryContactPhone,
      secondaryContactName: body.secondaryContactName ?? DEFAULT_CARD_DATA.secondaryContactName,
      secondaryContactRelation: body.secondaryContactRelation ?? DEFAULT_CARD_DATA.secondaryContactRelation,
      secondaryContactPhone: body.secondaryContactPhone ?? DEFAULT_CARD_DATA.secondaryContactPhone,
      hospitalPreference: body.hospitalPreference ?? DEFAULT_CARD_DATA.hospitalPreference,
    };

    const card = await prisma.medicalIdCard.upsert({
      where: { userId: user.id },
      update: payload,
      create: {
        userId: user.id,
        ...payload,
      },
    });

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
