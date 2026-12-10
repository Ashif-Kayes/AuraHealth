import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const appointmentId = searchParams.get('appointmentId');

    let whereClause: any = {};
    if (user.role === 'DOCTOR' && user.doctorProfile) {
      whereClause.doctorId = user.doctorProfile.id;
    } else {
      whereClause.patientId = user.id;
    }

    if (appointmentId) {
      whereClause.appointmentId = appointmentId;
    }

    const threads = await prisma.followupChatThread.findMany({
      where: whereClause,
      include: {
        appointment: {
          include: {
            doctor: {
              include: {
                user: { select: { name: true, avatar: true, email: true } },
              },
            },
            patient: { select: { id: true, name: true, avatar: true, email: true, phone: true } },
          },
        },
        patient: { select: { id: true, name: true, avatar: true, email: true } },
        doctor: {
          include: {
            user: { select: { name: true, avatar: true, email: true } },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    const now = new Date();

    // Enrich threads with live countdown
    const enrichedThreads = threads.map((th) => {
      const expires = new Date(th.expiresAt);
      const diffMs = expires.getTime() - now.getTime();
      const isActive = diffMs > 0 && th.isActive;
      const daysRemaining = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      const hoursRemaining = Math.max(0, Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)));

      return {
        ...th,
        isActive,
        daysRemaining,
        hoursRemaining,
      };
    });

    return NextResponse.json({ success: true, threads: enrichedThreads });
  } catch (err: any) {
    console.error('Error fetching followup threads:', err);
    return NextResponse.json({ error: 'Failed to fetch follow-up threads' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { appointmentId } = await req.json();
    if (!appointmentId) {
      return NextResponse.json({ error: 'Missing appointmentId' }, { status: 400 });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        doctor: { include: { user: true } },
        patient: true,
      },
    });

    if (!appointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // Check if thread already exists
    let thread = await prisma.followupChatThread.findUnique({
      where: { appointmentId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        doctor: { include: { user: true } },
        patient: true,
      },
    });

    if (!thread) {
      // 7-day expiration from consultation
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      thread = await prisma.followupChatThread.create({
        data: {
          appointmentId,
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          expiresAt,
          isActive: true,
          messages: {
            create: [
              {
                senderId: appointment.doctor.userId,
                senderName: appointment.doctor.user.name,
                senderRole: 'DOCTOR',
                messageType: 'TEXT',
                text: `সালাম ও শুভেচ্ছা। আপনার কনসালটেশন সম্পন্ন হয়েছে। আগামী ৭ দিন ওষুধের ডোজ সমন্বয় বা যেকোনো প্রয়োজনীয় ফলো-আপ প্রশ্নের জন্য এই চ্যাট বক্সটি সম্পূর্ণ বিনামূল্যে চালু থাকবে। কোনো জিজ্ঞাসা থাকলে নির্দ্বিধায় মেসেজ দিন।`,
              },
            ],
          },
        },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
          doctor: { include: { user: true } },
          patient: true,
        },
      });
    }

    const now = new Date();
    const diffMs = new Date(thread.expiresAt).getTime() - now.getTime();
    const daysRemaining = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    const hoursRemaining = Math.max(0, Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)));

    return NextResponse.json({
      success: true,
      thread: {
        ...thread,
        daysRemaining,
        hoursRemaining,
        isActive: diffMs > 0,
      },
    });
  } catch (err: any) {
    console.error('Error creating/fetching followup thread:', err);
    return NextResponse.json({ error: 'Failed to access follow-up thread' }, { status: 500 });
  }
}
