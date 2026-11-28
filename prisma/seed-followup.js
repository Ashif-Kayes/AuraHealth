const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const patient = await prisma.user.findUnique({ where: { email: 'ashifkayes26@gmail.com' } });
  const doc = await prisma.doctorProfile.findFirst({ include: { user: true } });
  if (!patient || !doc) {
    console.log('Patient or doc not found');
    return;
  }

  const apt = await prisma.appointment.upsert({
    where: {
      doctorId_appointmentDate_timeSlot: {
        doctorId: doc.id,
        appointmentDate: '2026-11-23',
        timeSlot: '11:30 AM',
      },
    },
    update: { status: 'CONFIRMED' },
    create: {
      patientId: patient.id,
      doctorId: doc.id,
      appointmentDate: '2026-11-23',
      timeSlot: '11:30 AM',
      status: 'CONFIRMED',
      problemDescription: 'বুক ধড়ফড় ও অ্যাসিডিটির সমস্যা',
      consultationType: 'VIDEO',
      consultationFee: doc.consultationFee,
      isPaid: true,
      meetingRoomId: 'ROOM-AURA-8821',
    },
  });

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  await prisma.followupChatThread.upsert({
    where: { appointmentId: apt.id },
    update: { isActive: true },
    create: {
      appointmentId: apt.id,
      patientId: patient.id,
      doctorId: doc.id,
      expiresAt,
      isActive: true,
      messages: {
        create: [
          {
            senderId: doc.userId,
            senderName: doc.user.name,
            senderRole: 'DOCTOR',
            text: 'সালাম ও শুভেচ্ছা। আপনার কনসালটেশন সম্পন্ন হয়েছে। আগামী ৭ দিন ওষুধের ডোজ সমন্বয় বা যেকোনো প্রয়োজনীয় ফলো-আপ প্রশ্নের জন্য এই চ্যাট বক্সটি সম্পূর্ণ বিনামূল্যে চালু থাকবে। কোনো জিজ্ঞাসা থাকলে নির্দ্বিধায় মেসেজ দিন।',
          },
        ],
      },
    },
  });

  console.log(`Seeded confirmed appointment and active 7-day follow-up thread with Dr. ${doc.user.name}`);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
