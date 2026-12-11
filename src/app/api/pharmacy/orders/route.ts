import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

const RIDERS_ROSTER = [
  { name: 'মো: রফিকুল ইসলাম (রাইডার আইডি: DH-402)', phone: '01712-889922' },
  { name: 'তানভীর হাসান (এক্সপ্রেস রাইডার: DH-118)', phone: '01855-334411' },
  { name: 'সাকিব আল মাহমুদ (ফার্মাসিউটিক্যাল কুরিয়ার স্পেশালিস্ট)', phone: '01911-778899' },
];

const AREA_PHARMACY_MAP: Record<string, string> = {
  'Dhanmondi, Dhaka': 'Lazz Pharma (মডেল ফার্মেসি - ধানমন্ডি শাখা)',
  'Mirpur, Dhaka': 'Lazz Pharma (মিরপুর-১০ সার্কেল মডেল ফার্মেসি)',
  'Gulshan & Banani, Dhaka': 'Tamanna Pharmacy (গুলশান-২ মডেল আউটলেট)',
  'Uttara, Dhaka': 'Arogga Express Hub (উত্তরা সেক্টর ৭ শাখা)',
  'Mohammadpur, Dhaka': 'Khidmah Model Pharmacy (মোহাম্মদপুর আউটলেট)',
  'Old Dhaka, Dhaka': 'Mitford Central Medicine Hub (পুরান ঢাকা শাখা)',
  'Chittagong Central': 'Lazz Pharma (জিইসি সার্কেল, চট্টগ্রাম)',
  'Sylhet Sadar': 'Shahjalal Model Pharmacy (সিলেট সদর)',
};

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const orders = await prisma.pharmacyOrder.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        prescriptionRef: {
          select: {
            id: true,
            diagnosis: true,
            doctor: {
              select: {
                specialization: true,
                user: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ success: true, orders });
  } catch (err: any) {
    console.error('Error fetching pharmacy orders:', err);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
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
      deliveryAddress,
      area = 'Dhanmondi, Dhaka',
      items,
      paymentMethod = 'CASH_ON_DELIVERY',
      prescriptionId = null,
      deliveryNote = '',
      pharmacyPartner = null,
    } = body;

    if (!patientName || !patientPhone || !deliveryAddress || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Please provide all required delivery details and at least one medicine item.' }, { status: 400 });
    }

    // Calculate subtotal and total savings
    let subtotal = 0;
    let savingsAmount = 0;

    for (const item of items) {
      const itemTotal = Number(item.totalPrice) || (Number(item.unitPrice) * (Number(item.quantity) || 1));
      subtotal += itemTotal;
      if (item.savings) {
        savingsAmount += Number(item.savings);
      }
    }

    const deliveryFee = 0; // Free 24h express delivery promo
    const discount = 0;
    const totalAmount = subtotal + deliveryFee - discount;

    const orderNumber = `AURA-RX-${Math.floor(1000 + Math.random() * 9000)}`;
    const randomRider = RIDERS_ROSTER[Math.floor(Math.random() * RIDERS_ROSTER.length)];
    const assignedPharmacy = pharmacyPartner || AREA_PHARMACY_MAP[area] || 'Lazz Pharma (মডেল ফার্মেসি - ধানমন্ডি আউটলেট)';

    const order = await prisma.pharmacyOrder.create({
      data: {
        orderNumber,
        userId: user.id,
        patientName,
        patientPhone,
        deliveryAddress,
        area,
        deliveryNote,
        prescriptionId: prescriptionId || null,
        itemsJson: JSON.stringify(items),
        subtotal,
        deliveryFee,
        discount,
        totalAmount,
        savingsAmount,
        paymentMethod,
        paymentStatus: paymentMethod === 'BKASH' || paymentMethod === 'NAGAD' ? 'PAID' : 'PENDING',
        deliveryStatus: 'ORDERED',
        pharmacyPartner: assignedPharmacy,
        estimatedDelivery: 'আজকের মধ্যে (২৪ ঘণ্টার এক্সপ্রেস হোম ডেলিভারি)',
        riderName: randomRider.name,
        riderPhone: randomRider.phone,
      },
    });

    // Send Real Order Confirmation Email via Gmail SMTP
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

        const itemsListHtml = items.map((it: any) => `
          <tr style="border-bottom: 1px solid #334155;">
            <td style="padding: 10px; color: #f8fafc;">${it.brandName} (${it.strength})</td>
            <td style="padding: 10px; text-align: center; color: #cbd5e1;">${it.quantity} পাতা</td>
            <td style="padding: 10px; text-align: right; color: #34d399; font-weight: bold;">৳${(Number(it.totalPrice) || 0).toFixed(2)}</td>
          </tr>
        `).join('');

        const orderEmailHtml = `
          <!DOCTYPE html>
          <html>
          <body style="font-family: -apple-system, BlinkMacSystemFont, Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 24px;">
            <div style="max-width: 580px; margin: 0 auto; background-color: #1e293b; border: 2px solid #10b981; border-radius: 18px; padding: 28px; box-shadow: 0 20px 40px rgba(16,185,129,0.15);">
              <div style="text-align: center; margin-bottom: 20px;">
                <h1 style="color: #34d399; font-size: 22px; margin: 0;">💊 ঔষধ অর্ডার সফলভাবে গৃহীত হয়েছে!</h1>
                <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0 0;">অর্ডার নম্বর: <strong style="color: #f8fafc;">${orderNumber}</strong></p>
              </div>

              <div style="background-color: #0f172a; border-radius: 12px; padding: 16px; margin-bottom: 20px; border: 1px solid #334155;">
                <p style="margin: 4px 0; font-size: 13px;"><strong>পার্টনার ফার্মেসি:</strong> <span style="color: #38bdf8; font-weight: bold;">${assignedPharmacy}</span></p>
                <p style="margin: 4px 0; font-size: 13px;"><strong>গ্রহীতা:</strong> ${patientName} (${patientPhone})</p>
                <p style="margin: 4px 0; font-size: 13px;"><strong>ঠিকানা:</strong> ${deliveryAddress}, ${area}</p>
                <p style="margin: 4px 0; font-size: 13px;"><strong>পেমেন্ট মেথড:</strong> ${paymentMethod === 'BKASH' ? 'bKash (Paid)' : 'ক্যাশ অন ডেলিভারি'}</p>
                <p style="margin: 4px 0; font-size: 13px;"><strong>নির্ধারিত রাইডার:</strong> ${randomRider.name} (${randomRider.phone})</p>
              </div>

              <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px;">
                <thead>
                  <tr style="background-color: #334155; color: #cbd5e1;">
                    <th style="padding: 10px; text-align: left;">ঔষধ</th>
                    <th style="padding: 10px; text-align: center;">পরিমাণ</th>
                    <th style="padding: 10px; text-align: right;">মূল্য</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsListHtml}
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="2" style="padding: 10px; font-weight: bold; color: #f8fafc;">সর্বমোট প্রদেয় (ফ্রি ডেলিভারি):</td>
                    <td style="padding: 10px; text-align: right; font-weight: bold; font-size: 16px; color: #34d399;">৳${totalAmount.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>

              <div style="border-top: 1px solid #334155; padding-top: 16px; font-size: 12px; color: #94a3b8; text-align: center;">
                আপনার ঔষধ দ্রুততম সময়ে পৌঁছে দেওয়া হবে।<br>
                © AuraHealth 24/7 E-Pharmacy & Express Delivery Grid
              </div>
            </div>
          </body>
          </html>
        `;

        await transporter.sendMail({
          from: `"AuraHealth E-Pharmacy" <${process.env.GMAIL_USER}>`,
          to: user.email,
          subject: `💊 [ঔষধ অর্ডার কনফার্মেশন] ${orderNumber} - ${assignedPharmacy}`,
          html: orderEmailHtml,
        });
        console.log(`\n💊 [PHARMACY ORDER EMAIL SENT] Order ${orderNumber} sent to ${user.email}\n`);
      } catch (mailErr: any) {
        console.error('Failed to send pharmacy order email:', mailErr.message);
      }
    }

    return NextResponse.json({ success: true, order });
  } catch (err: any) {
    console.error('Error creating pharmacy order:', err);
    return NextResponse.json({ error: 'Failed to place medicine order' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { orderId, newStatus } = body;

    const validStatuses = ['ORDERED', 'PACKING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
    if (!orderId || !validStatuses.includes(newStatus)) {
      return NextResponse.json({ error: 'Invalid order id or status' }, { status: 400 });
    }

    const updated = await prisma.pharmacyOrder.update({
      where: { id: orderId, userId: user.id },
      data: { deliveryStatus: newStatus },
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (err: any) {
    console.error('Error updating order:', err);
    return NextResponse.json({ error: 'Failed to update order status' }, { status: 500 });
  }
}
