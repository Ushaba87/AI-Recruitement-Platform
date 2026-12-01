import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/jwt';
import { getRegistrationPasswordError, isValidPhoneNumber, isValidRegistrationEmail } from '@/lib/auth/registration-validation';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, password, organization, phone, role, department, title } = body;
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!cleanName || !cleanEmail || !cleanPassword) {
      return NextResponse.json(
        { error: 'Name, email, and password are required' },
        { status: 400 }
      );
    }

    if (!['CANDIDATE', 'RECRUITER'].includes(role)) {
      return NextResponse.json({ error: 'Choose a candidate or recruiter account. Administrator accounts are created by the platform administrator.' }, { status: 400 });
    }

    if (!isValidRegistrationEmail(cleanEmail)) {
      return NextResponse.json({ error: 'Enter a valid email address, such as name@company.com.' }, { status: 400 });
    }

    const passwordError = getRegistrationPasswordError(cleanPassword);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const cleanOrganization = typeof organization === 'string' ? organization.trim().replace(/\s+/g, ' ') : '';
    if (role === 'RECRUITER' && !cleanOrganization) {
      return NextResponse.json({ error: 'Recruiter accounts need a company or organization name.' }, { status: 400 });
    }
    const cleanPhone = typeof phone === 'string' ? phone.trim().replace(/\s+/g, ' ') : '';
    if (role === 'RECRUITER' && !isValidPhoneNumber(cleanPhone)) {
      return NextResponse.json({ error: 'Enter a valid recruiter phone number with 7 to 15 digits.' }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 400 }
      );
    }

    // Find or create organization if provided
    let orgId: string | null = null;
    if (cleanOrganization) {
      const organizations = await prisma.organization.findMany({ select: { id: true, name: true } });
      let org = organizations.find((item) => item.name.trim().replace(/\s+/g, ' ').toLocaleLowerCase() === cleanOrganization.toLocaleLowerCase());
      if (!org) {
        org = await prisma.organization.create({
          data: { name: cleanOrganization },
        });
      }
      orgId = org.id;
    }

    const hashedPassword = await hashPassword(password);
    const assignedRole = role as 'RECRUITER' | 'CANDIDATE';

    // Account creation with role-specific profile
    const user = await prisma.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        password_hash: hashedPassword,
        role: assignedRole,
        organization_id: orgId,
        is_active: true,
        candidate_profile: assignedRole === 'CANDIDATE' ? {
          create: {
            education: null,
          },
        } : undefined,
        recruiter_profile: assignedRole === 'RECRUITER' ? {
          create: {
            department: department || 'Talent Acquisition',
            title: title || 'Technical Recruiter',
            phone: cleanPhone,
          },
        } : undefined,
      },
    });

    return NextResponse.json(
      {
        message: 'Account registered successfully!',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          is_active: user.is_active,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Registration error:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json({ error: 'An account with that email already exists.' }, { status: 409 });
    }
    return NextResponse.json(
      { error: 'Failed to create user account' },
      { status: 500 }
    );
  }
}
