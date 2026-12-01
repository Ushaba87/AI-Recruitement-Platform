import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const notifications = await prisma.notification.findMany({
    where: { user_id: session.id },
    orderBy: { created_at: 'desc' },
    take: 20,
  });

  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((notification) => !notification.is_read).length,
  });
}

export async function PATCH(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  if (typeof body.id !== 'string' || !body.id) {
    return NextResponse.json({ error: 'Notification ID is required' }, { status: 400 });
  }

  await prisma.notification.updateMany({
    where: { id: body.id, user_id: session.id },
    data: { is_read: true },
  });

  return NextResponse.json({ message: 'Notification marked as read' });
}
