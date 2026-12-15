import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const contacts = await prisma.emergencyContact.findMany({
      where: { userId: user.id },
      orderBy: { isPrimary: 'desc' },
    });

    return NextResponse.json({ contacts });
  } catch (error: any) {
    console.error('Fetch emergency contacts error:', error);
    return NextResponse.json({ error: 'Failed to retrieve emergency contacts' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, relationship, phone, isPrimary = false } = body;

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Contact name and phone number are required' },
        { status: 400 }
      );
    }

    if (isPrimary) {
      // Clear other primary flags
      await prisma.emergencyContact.updateMany({
        where: { userId: user.id },
        data: { isPrimary: false },
      });
    }

    const contact = await prisma.emergencyContact.create({
      data: {
        userId: user.id,
        name,
        relationship: relationship || 'Family',
        phone,
        isPrimary: Boolean(isPrimary),
      },
    });

    return NextResponse.json({ success: true, contact });
  } catch (error: any) {
    console.error('Create emergency contact error:', error);
    return NextResponse.json({ error: 'Failed to save emergency contact' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getCurrentUser({ omitMedia: true });
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Contact ID is required' }, { status: 400 });
    }

    await prisma.emergencyContact.deleteMany({
      where: { id, userId: user.id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete emergency contact error:', error);
    return NextResponse.json({ error: 'Failed to delete contact' }, { status: 500 });
  }
}
