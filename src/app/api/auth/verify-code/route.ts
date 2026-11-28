import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, code } = body;

    if (!email || !code) {
      return NextResponse.json(
        { error: 'ইমেইল এবং ৬-সংখ্যার ভেরিফিকেশন কোড আবশ্যক।' },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanCode = code.toString().trim();

    // Find valid verification record
    const record = await prisma.emailVerification.findFirst({
      where: {
        email: cleanEmail,
        code: cleanCode,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      return NextResponse.json(
        { error: 'ভুল অথবা মেয়াদোত্তীর্ণ ভেরিফিকেশন কোড। অনুগ্রহ করে সঠিক ৬-সংখ্যার কোডটি লিখুন অথবা পুনরায় কোড পাঠান।' },
        { status: 400 }
      );
    }

    // Mark as verified
    await prisma.emailVerification.update({
      where: { id: record.id },
      data: { verified: true },
    });

    return NextResponse.json({
      success: true,
      message: 'ইমেইল সফলভাবে ভেরিফাইড হয়েছে! এখন আপনার সুরক্ষিত পাসওয়ার্ড সেট করুন।',
      email: cleanEmail,
    });
  } catch (err: any) {
    console.error('Error verifying code:', err);
    return NextResponse.json(
      { error: 'কোড যাচাই করতে সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।' },
      { status: 500 }
    );
  }
}
