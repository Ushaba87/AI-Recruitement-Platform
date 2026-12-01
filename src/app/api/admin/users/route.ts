import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const role = searchParams.get('role');
  const status = searchParams.get('status');

  const whereClause: any = {};
  if (role) whereClause.role = role;
  if (status === 'pending') whereClause.is_active = false;
  if (status === 'active') whereClause.is_active = true;

  const users = await prisma.user.findMany({
    where: whereClause,
    orderBy: { created_at: 'desc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      is_active: true,
      created_at: true,
      organization: { select: { name: true } },
      candidate_profile: true,
      recruiter_profile: true,
    },
  });

  return NextResponse.json({ users });
}
