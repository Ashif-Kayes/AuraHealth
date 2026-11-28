import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { validateEmailDomain, sendVerificationEmail } from '@/lib/mailer';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, role = 'PATIENT', bmdcRegNum } = body;

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'অনুগ্রহ করে একটি সঠিক ইমেইল এড্রেস লিখুন।' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // 1. Validate real email domain with active DNS MX records
    const domainValidation = await validateEmailDomain(cleanEmail);
    if (!domainValidation.valid) {
      return NextResponse.json(
        { error: domainValidation.reason || 'একটি সক্রিয় ও আসল ইমেইল এড্রেস প্রদান করুন (যেমন: gmail.com)।' },
        { status: 400 }
      );
    }

    // 2. Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'এই ইমেইল দিয়ে ইতোমধ্যে একটি অ্যাকাউন্ট নিবন্ধিত রয়েছে। অনুগ্রহ করে সাইন-ইন করুন।' },
        { status: 409 }
      );
    }

    // 3. If Doctor, check unique BMDC if provided
    if (role === 'DOCTOR' && bmdcRegNum) {
      const existingBmdc = await prisma.doctorProfile.findUnique({
        where: { bmdcRegNum: bmdcRegNum.trim() },
      });
      if (existingBmdc) {
        return NextResponse.json(
          { error: 'এই BMDC রেজিস্ট্রেশন নম্বর দিয়ে ইতোমধ্যে একজন ডাক্তার নিবন্ধিত রয়েছেন।' },
          { status: 409 }
        );
      }
    }

    // 4. Generate 6-digit numeric verification code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    // Delete any previous pending codes for this email
    await prisma.emailVerification.deleteMany({
      where: { email: cleanEmail },
    });

    // Save in database
    await prisma.emailVerification.create({
      data: {
        email: cleanEmail,
        code,
        role: role === 'DOCTOR' ? 'DOCTOR' : 'PATIENT',
        expiresAt,
        verified: false,
      },
    });

    // 5. Send real verification email via Nodemailer
    const sendResult = await sendVerificationEmail(cleanEmail, code, role);

    if (sendResult.delivered) {
      return NextResponse.json({
        success: true,
        delivered: true,
        message: `আপনার ইমেইল ইনবক্সে (${cleanEmail}) ৬-সংখ্যার ভেরিফিকেশন কোড পাঠানো হয়েছে। অনুগ্রহ করে আপনার ইনবক্স অথবা স্প্যাম ফোল্ডার চেক করুন।`,
        email: cleanEmail,
        expiresInMinutes: 10,
      });
    } else {
      // SMTP not configured or failed - return helpful testing fallback
      return NextResponse.json({
        success: true,
        delivered: false,
        requiresSmtp: true,
        smtpError: sendResult.error || null,
        message: `ইমেইল সার্ভিস (.env.local) পেন্ডিং রয়েছে। টেস্টিংয়ের সুবিধার্থে আপনার ভেরিফিকেশন কোড নিচে দেওয়া হলো।`,
        email: cleanEmail,
        devCode: code,
        expiresInMinutes: 10,
      });
    }
  } catch (err: any) {
    console.error('Error sending verification code:', err);
    return NextResponse.json(
      { error: 'ভেরিফিকেশন কোড পাঠাতে সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।' },
      { status: 500 }
    );
  }
}
