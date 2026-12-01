import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { prisma } from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/jwt';
import { getRegistrationPasswordError, isValidRegistrationEmail } from '@/lib/auth/registration-validation';

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const recruiters = await prisma.user.findMany({
    where: { role: 'RECRUITER' },
    include: {
      recruiter_profile: true,
      organization: true,
      jobs: { select: { id: true, title: true } },
    },
    orderBy: { created_at: 'desc' },
  });

  return NextResponse.json({ recruiters });
}

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json();
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const { department, title, phone } = body;

  if (!name || !email || !password) {
    return NextResponse.json({ error: 'Missing required recruiter fields' }, { status: 400 });
  }

  if (!isValidRegistrationEmail(email)) {
    return NextResponse.json({ error: 'Enter a valid email address, such as name@company.com.' }, { status: 400 });
  }
  const passwordError = getRegistrationPasswordError(password);
  if (passwordError) return NextResponse.json({ error: passwordError }, { status: 400 });

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: 'User with email already exists' }, { status: 400 });
  }

  const hashedPassword = await hashPassword(password);

  const recruiter = await prisma.user.create({
    data: {
      name,
      email,
      password_hash: hashedPassword,
      role: 'RECRUITER',
      organization_id: session.organization_id,
      is_active: true, // Recruiter created by Admin is automatically active
      recruiter_profile: {
        create: {
          department: department || 'Engineering',
          title: title || 'Technical Recruiter',
          phone: phone || '',
        },
      },
    },
    include: { recruiter_profile: true },
  });

  return NextResponse.json({ message: 'Recruiter created successfully', recruiter }, { status: 201 });
}
