import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

const TECHNICIAN_ROSTER = [
  { name: 'মোঃ তানভীর আহমেদ (সিনিয়র মেডিকেল টেকনোলজিস্ট)', phone: '01788-123456' },
  { name: 'নাসরিন আক্তার (ল্যাব টেকনিশিয়ান - ভেনিপাংচার স্পেশালিস্ট)', phone: '01711-987654' },
  { name: 'আরিফুল ইসলাম (সার্টিফাইড ফ্লেবোটোমিস্ট - আইসিডিডিআরবি ট্রেইন্ড)', phone: '01822-456789' },
];

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const bookings = await prisma.homeDiagnosticBooking.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ success: true, bookings });
  } catch (err: any) {
    console.error('Error fetching diagnostic bookings:', err);
    return NextResponse.json({ error: 'Failed to fetch bookings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      patientName,
      patientPhone,
      patientAge,
      patientGender,
      address,
      city = 'Dhaka',
      preferredDate,
      timeSlot,
      tests,
      notes,
      paymentMethod = 'CASH_ON_COLLECTION',
    } = body;

    if (!patientName || !patientPhone || !address || !preferredDate || !timeSlot || !tests || tests.length === 0) {
      return NextResponse.json({ error: 'Please provide all required booking details and at least one test.' }, { status: 400 });
    }

    // Calculate total
    const totalAmount = tests.reduce((sum: number, t: any) => sum + (Number(t.price) || 0), 0);
    const bookingNumber = `AURA-LAB-${Math.floor(1000 + Math.random() * 9000)}`;

    // Assign certified technician
    const tech = TECHNICIAN_ROSTER[Math.floor(Math.random() * TECHNICIAN_ROSTER.length)];
    const sampleBarcodes = `BAR-${Math.floor(100000 + Math.random() * 900000)}`;

    const booking = await prisma.homeDiagnosticBooking.create({
      data: {
        userId: user.id,
        bookingNumber,
        patientName,
        patientPhone,
        patientAge: patientAge ? parseInt(patientAge) : 32,
        patientGender: patientGender || 'MALE',
        address,
        city,
        preferredDate,
        timeSlot,
        testsJson: JSON.stringify(tests),
        totalAmount,
        collectionFee: 0.0, // Free promotional home collection
        paymentMethod,
        paymentStatus: paymentMethod === 'BKASH' ? 'PAID' : 'PENDING',
        status: 'TECHNICIAN_ASSIGNED',
        technicianName: tech.name,
        technicianPhone: tech.phone,
        technicianArriving: `${preferredDate} • নির্ধারিত স্লটে পৌঁছে যাবেন`,
        sampleBarcodes,
        notes: notes || 'রোগীর হোম স্যাম্পল সংগ্রহ করার নির্দেশ রয়েছে।',
      },
    });

    return NextResponse.json({
      success: true,
      booking,
      message: `বুকিং সফল হয়েছে! ট্র্যাকিং কোড: ${bookingNumber}। ল্যাব টেকনিশিয়ান ${tech.name} নির্ধারিত সময়ে আপনার ঠিকানায় উপস্থিত হবেন।`,
    });
  } catch (err: any) {
    console.error('Error creating diagnostic booking:', err);
    return NextResponse.json({ error: 'Failed to create diagnostic booking' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { bookingId, status } = await req.json();
    if (!bookingId || !status) {
      return NextResponse.json({ error: 'Missing bookingId or status' }, { status: 400 });
    }

    const booking = await prisma.homeDiagnosticBooking.findUnique({
      where: { id: bookingId },
    });

    if (!booking || booking.userId !== user.id) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    let vaultDocId = booking.vaultDocumentId;

    // When status changes to COMPLETED, auto-create a Medical Vault document
    if (status === 'COMPLETED' && !booking.vaultDocumentId) {
      const tests = JSON.parse(booking.testsJson || '[]');
      const testNames = tests.map((t: any) => t.name).join(', ');

      const doc = await prisma.medicalDocument.create({
        data: {
          userId: user.id,
          title: `Home Lab Report - ${booking.bookingNumber} (${testNames.slice(0, 40)})`,
          category: 'LAB_REPORT',
          fileUrl: '/mock-files/diagnostic_report.pdf',
          fileType: 'application/pdf',
          fileSize: 428000,
          doctorName: 'AuraHealth Central Diagnostic Laboratory',
          hospital: 'AuraHealth Accredited Lab & Research Center',
          documentDate: new Date(),
          notes: `Home collection ID: ${booking.bookingNumber}. Tests: ${testNames}. Technician: ${booking.technicianName}`,
        },
      });
      vaultDocId = doc.id;
    }

    const updated = await prisma.homeDiagnosticBooking.update({
      where: { id: bookingId },
      data: {
        status,
        vaultDocumentId: vaultDocId,
        paymentStatus: status === 'COMPLETED' ? 'PAID' : booking.paymentStatus,
      },
    });

    return NextResponse.json({ success: true, booking: updated });
  } catch (err: any) {
    console.error('Error updating diagnostic booking:', err);
    return NextResponse.json({ error: 'Failed to update booking' }, { status: 500 });
  }
}
