import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { isHeicImageDataUrl, normalizeBrowserImageDataUrl } from '@/lib/image-normalize';

export async function GET(
  _req: Request,
  context: { params: { userId: string } }
) {
  try {
    const userId = context.params?.userId;
    if (!userId) {
      return new NextResponse('Missing user ID', { status: 400 });
    }

    const row = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatar: true },
    });

    if (!row?.avatar) {
      return new NextResponse('Not found', { status: 404 });
    }

    let raw = row.avatar.trim();
    if (/^https?:\/\//i.test(raw)) {
      return NextResponse.redirect(raw, 302);
    }

    if (isHeicImageDataUrl(raw)) {
      const converted = await normalizeBrowserImageDataUrl(raw);
      if (converted !== raw) {
        raw = converted;
        prisma.user.update({ where: { id: userId }, data: { avatar: converted } }).catch(() => {});
      }
    }

    const match = raw.match(/^data:([^;]+);base64,(.+)$/i);
    if (!match) {
      return new NextResponse('Invalid image format', { status: 404 });
    }

    const mime = match[1] || 'image/jpeg';
    const bytes = Buffer.from(match[2], 'base64');

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Avatar serve error:', error);
    return new NextResponse('Failed to serve avatar', { status: 500 });
  }
}
