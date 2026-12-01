import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/session';
import { isValidPhoneNumber } from '@/lib/auth/registration-validation';
import { prisma } from '@/lib/db/prisma';

export async function PATCH(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (session.role !== 'RECRUITER') {
    return NextResponse.json({ error: 'Only recruiters can update recruiter contact details.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
    const title = typeof body.title === 'string' ? body.title.trim().replace(/\s+/g, ' ') : '';
    const department = typeof body.department === 'string' ? body.department.trim().replace(/\s+/g, ' ') : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().replace(/\s+/g, ' ') : '';
    if (!name || name.length > 100) {
      return NextResponse.json({ error: 'Enter a name with 1 to 100 characters.' }, { status: 400 });
    }
    if (title.length > 100 || department.length > 100) {
      return NextResponse.json({ error: 'Recruiter title and department must be 100 characters or fewer.' }, { status: 400 });
    }
    if (phone && !isValidPhoneNumber(phone)) {
      return NextResponse.json({ error: 'Enter a valid phone number with 7 to 15 digits.' }, { status: 400 });
    }

    const [user, profile] = await prisma.$transaction([
      prisma.user.update({
        where: { id: session.id },
        data: { name },
        select: { name: true },
      }),
      prisma.recruiterProfile.upsert({
        where: { user_id: session.id },
        update: { title: title || null, department: department || null, phone: phone || null },
        create: { user_id: session.id, title: title || null, department: department || null, phone: phone || null },
        select: { title: true, department: true, phone: true },
      }),
    ]);

    return NextResponse.json({ message: 'Recruiter profile saved.', user, profile });
  } catch (error) {
    console.error('Error updating recruiter profile:', error);
    return NextResponse.json({ error: 'Could not save recruiter profile.' }, { status: 500 });
  }
}
