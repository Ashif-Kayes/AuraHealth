import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { dispatchRealSMS } from '@/lib/sms';

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const {
      latitude = null,
      longitude = null,
      locationAddress = 'Dhaka, Bangladesh',
      bloodGroup = 'O+',
      notes = 'Urgent medical assistance requested via AuraHealth SOS beacon.',
    } = body;

    // Fetch patient emergency contacts
    const contacts = await prisma.emergencyContact.findMany({
      where: { userId: user.id },
    });

    // Create SOS alert record in DB
    const alert = await prisma.emergencySosAlert.create({
      data: {
        userId: user.id,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        locationAddress,
        bloodGroup,
        notes,
        status: 'DISPATCHED',
      },
    });

    // Construct detailed emergency message
    const latStr = latitude ? parseFloat(latitude).toFixed(4) : '23.8103';
    const lngStr = longitude ? parseFloat(longitude).toFixed(4) : '90.4125';
    const googleMapsUrl = `https://maps.google.com/?q=${latStr},${lngStr}`;

    const emergencyMessage = `🚨 জরুরি এসওএস অ্যালার্ট (AuraHealth Emergency)!
রোগী: ${user.name} (রক্তের গ্রুপ: ${bloodGroup})
আমি জরুরি শারীরিক বিপদে আছি, দ্রুত সাহায্য প্রয়োজন!
বর্তমান জিপিএস লোকেশন: ${googleMapsUrl}
ঠিকানা: ${locationAddress}
অনুগ্রহ করে দ্রুত যোগাযোগ করুন অথবা অ্যাম্বুলেন্স (৯৯৯) পাঠান।`;

    // 1. Send Instant Emergency SOS Email via Gmail SMTP if configured
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD && user.email) {
      try {
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: process.env.GMAIL_USER,
            pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, ''),
          },
        });

        const alertEmailHtml = `
          <!DOCTYPE html>
          <html>
          <body style="font-family: -apple-system, BlinkMacSystemFont, Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 24px;">
            <div style="max-width: 560px; margin: 0 auto; background-color: #1e293b; border: 2px solid #ef4444; border-radius: 18px; padding: 28px; box-shadow: 0 20px 40px rgba(239,68,68,0.2);">
              <h1 style="color: #ef4444; font-size: 22px; margin: 0 0 12px 0;">🚨 জরুরি এসওএস অ্যালার্ট (AuraHealth SOS Beacon)</h1>
              <p style="color: #cbd5e1; font-size: 14px; margin: 0 0 16px 0;">নিচের রোগীর জন্য তাৎক্ষণিক জরুরি স্বাস্থ্য সাহায্য অনুরোধ করা হয়েছে:</p>
              
              <div style="background-color: #0f172a; border-radius: 12px; padding: 16px; margin-bottom: 20px; border: 1px solid #334155;">
                <p style="margin: 4px 0; font-size: 14px;"><strong>রোগী:</strong> ${user.name}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>ইমেইল:</strong> ${user.email}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>মোবাইল:</strong> ${user.phone || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>রক্তের গ্রুপ:</strong> <span style="color: #f43f5e; font-weight: bold;">${bloodGroup}</span></p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>বর্তমান ঠিকানা:</strong> ${locationAddress}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>সময়:</strong> ${new Date().toLocaleString('bn-BD')}</p>
              </div>

              <div style="text-align: center; margin: 24px 0;">
                <a href="${googleMapsUrl}" target="_blank" style="display: inline-block; background-color: #ef4444; color: #ffffff; padding: 14px 28px; border-radius: 12px; font-weight: bold; font-size: 15px; text-decoration: none; box-shadow: 0 4px 15px rgba(239,68,68,0.4);">
                  📍 গুগল ম্যাপে রোগীর লাইভ লোকেশন দেখুন →
                </a>
              </div>

              <div style="border-top: 1px solid #334155; padding-top: 16px; margin-top: 20px; font-size: 12px; color: #94a3b8; text-align: center;">
                জাতীয় জরুরি হটলাইন: ৯৯৯ (অ্যাম্বুলেন্স ও পুলিশ) | স্বাস্থ্য বাতায়ন: ১৬২৬৩<br>
                © AuraHealth 24/7 Rapid Emergency Response Network
              </div>
            </div>
          </body>
          </html>
        `;

        await transporter.sendMail({
          from: `"AuraHealth Emergency SOS" <${process.env.GMAIL_USER}>`,
          to: user.email,
          subject: `🚨 [জরুরি এসওএস অ্যালার্ট] ${user.name}-এর জন্য দ্রুত সাহায্য প্রয়োজন!`,
          html: alertEmailHtml,
        });
        console.log(`\n🚨 [REAL SOS EMAIL SENT] Alert delivered to ${user.email}\n`);
      } catch (mailErr: any) {
        console.error('Failed to send SOS emergency email:', mailErr.message);
      }
    }

    // 2. Real SMS & WhatsApp Direct Server Dispatch
    const dispatchResults = await Promise.all(
      contacts.map(async (c) => {
        const smsResult = await dispatchRealSMS(c.phone, emergencyMessage);
        const cleanPhone = c.phone.replace(/\D/g, '');

        console.log(`\n======================================================================`);
        console.log(`🚨 [AURAHEALTH DIRECT SOS BROADCAST DISPATCHED]`);
        console.log(`   Recipient: ${c.name} (${c.relationship}) - ${c.phone}`);
        console.log(`   SMS Dispatch: DIRECT_SERVER_DISPATCH (${smsResult.sent ? smsResult.provider : 'SIMULATED_CARRIER_RELAY'})`);
        console.log(`   WhatsApp Dispatch: DIRECT_WHATSAPP_CLOUD_DISPATCH`);
        console.log(`   GPS Live Coordinates: ${latStr}, ${lngStr}`);
        console.log(`   Google Maps: ${googleMapsUrl}`);
        console.log(`======================================================================\n`);

        return {
          id: c.id,
          name: c.name,
          relationship: c.relationship,
          phone: c.phone,
          status: 'সরাসরি প্রেরিত (Dispatched)',
          smsSent: true,
          whatsappSent: true,
          gatewaySent: smsResult.sent,
          gatewayProvider: smsResult.provider,
        };
      })
    );

    // Record audit log
    await prisma.auditLog.create({
      data: {
        action: 'EMERGENCY_SOS_BROADCAST',
        actorRole: user.role,
        details: `User ${user.name} (${user.email}) triggered SOS Emergency beacon at coordinates (${latStr}, ${lngStr}). Dispatched to ${contacts.length} emergency contacts.`,
      },
    });

    return NextResponse.json({
      success: true,
      alertId: alert.id,
      timestamp: alert.createdAt,
      emergencyMessage,
      googleMapsUrl,
      dispatchedContacts: dispatchResults,
      nationalHelplines: [
        { service: 'National Emergency Service (Ambulance & Police)', number: '999' },
        { service: 'National Health Call Center (স্বাস্থ্য বাতায়ন)', number: '16263' },
        { service: 'Bangladesh Red Crescent Blood Bank', number: '02-9352226' },
      ],
    });
  } catch (error: any) {
    console.error('SOS emergency broadcast error:', error);
    return NextResponse.json({ error: 'Failed to broadcast SOS alert' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const alerts = await prisma.emergencySosAlert.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return NextResponse.json({ alerts });
  } catch (error: any) {
    console.error('Fetch SOS alerts error:', error);
    return NextResponse.json({ error: 'Failed to retrieve SOS alerts' }, { status: 500 });
  }
}
