import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  const userId = (await params).id;
  const { is_active, role } = await req.json();

  const updateData: any = {};
  if (typeof is_active === 'boolean') updateData.is_active = is_active;
  if (role) updateData.role = role;

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      is_active: true,
      updated_at: true,
    },
  });

  return NextResponse.json({
    message: 'User status updated successfully',
    user: updatedUser,
  });
}
