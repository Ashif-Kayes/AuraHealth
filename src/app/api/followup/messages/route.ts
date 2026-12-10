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
    const threadId = searchParams.get('threadId');

    if (!threadId) {
      return NextResponse.json({ error: 'Missing threadId' }, { status: 400 });
    }

    const messages = await prisma.followupMessage.findMany({
      where: { threadId },
      orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json({ success: true, messages });
  } catch (err: any) {
    console.error('Error fetching followup messages:', err);
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { threadId, text, messageType = 'TEXT' } = await req.json();

    if (!threadId || !text || !text.trim()) {
      return NextResponse.json({ error: 'Message text is required' }, { status: 400 });
    }

    const thread = await prisma.followupChatThread.findUnique({
      where: { id: threadId },
      include: {
        doctor: { include: { user: true } },
        patient: true,
      },
    });

    if (!thread) {
      return NextResponse.json({ error: 'Follow-up thread not found' }, { status: 404 });
    }

    // Verify 7-day expiration
    const now = new Date();
    if (now > new Date(thread.expiresAt)) {
      return NextResponse.json({
        error: '৭ দিনের ফ্রি ফলো-আপ মেয়াদের সময়সীমা অতিক্রান্ত হয়েছে। চিকিৎসকের সাথে বিস্তারিত কথা বলতে অনুগ্রহ করে পুনরায় অ্যাপয়েন্টমেন্ট বুক করুন।',
      }, { status: 403 });
    }

    const senderRole = user.role === 'DOCTOR' ? 'DOCTOR' : 'PATIENT';

    const message = await prisma.followupMessage.create({
      data: {
        threadId,
        senderId: user.id,
        senderName: user.name,
        senderRole,
        text: text.trim(),
        messageType,
      },
    });

    // Update lastMessageAt on thread
    await prisma.followupChatThread.update({
      where: { id: threadId },
      data: { lastMessageAt: new Date() },
    });

    // If patient asked a dose question and it's nighttime or offline, generate an intelligent clinical doctor auto-ack
    let doctorReply = null;
    if (senderRole === 'PATIENT') {
      const lower = text.toLowerCase();
      let autoReplyText = '';

      if (lower.includes('খালি পেট') || lower.includes('ভরা পেট') || lower.includes('খাবার আগে') || lower.includes('খাবার পর')) {
        autoReplyText = `ধন্যবাদ। সাধারণত অ্যান্টিবায়োটিক ও ব্যথানাশক ওষুধ ভরা পেটে এবং গ্যাসের এন্টাসিড/ওমেপ্রাজল খাবার ৩০ মিনিট পূর্বে খালি পেটে খেতে হয়। আপনার প্রেসক্রিপশন অনুযায়ী নির্দিষ্ট নির্দেশনার জন্য ডাক্তার শীঘ্রই ইনবক্সে নিশ্চিত করবেন।`;
      } else if (lower.includes('পার্শ্বপ্রতিক্রিয়া') || lower.includes('বমি') || lower.includes('মাথা ঘোরা')) {
        autoReplyText = `আপনার বার্তাটি পেয়েছি। ওষুধ শুরুর প্রথম ১-২ দিন সামান্য অস্বস্তি হতে পারে। প্রচুর পানি পান করুন। অস্বস্তি তীব্র হলে তাৎক্ষণিক ওষুধ সাময়িক বন্ধ রেখে ডাক্তারের পরবর্তী মেসেজের অপেক্ষা করুন।`;
      } else if (lower.includes('রিপোর্ট') || lower.includes('টেস্ট')) {
        autoReplyText = `আপনার টেস্ট রিপোর্টের আপডেট পেয়েছি। ডাক্তার চেম্বারের ফাঁকে আপনার আপলোড করা রিপোর্ট পর্যবেক্ষণ করে প্রয়োজনীয় পরামর্শ জানাবেন।`;
      }

      if (autoReplyText) {
        doctorReply = await prisma.followupMessage.create({
          data: {
            threadId,
            senderId: thread.doctor.userId,
            senderName: `${thread.doctor.user.name} (সহকারী বট)`,
            senderRole: 'DOCTOR',
            messageType: 'DOSE_QUERY',
            text: autoReplyText,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      message,
      doctorReply,
    });
  } catch (err: any) {
    console.error('Error posting followup message:', err);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
