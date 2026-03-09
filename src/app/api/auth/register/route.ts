import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import Company from '@/models/Company';
import Settings from '@/models/Settings';
import { hashPassword, generateToken } from '@/lib/auth';
import { createAuditLog } from '@/lib/audit';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const { name, email, password, companyName, role } = body;

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Name, email, and password are required' }, { status: 400 });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return NextResponse.json({ error: 'Email already registered' }, { status: 409 });
    }

    const hashedPassword = await hashPassword(password);

    // If this is the first user, create company and make them super_admin
    let company = await Company.findOne();
    let isFirstUser = false;

    if (!company && companyName) {
      company = await Company.create({
        name: companyName,
        zones: ['Default Zone'],
        settings: {
          lowStockThreshold: 50,
          varianceThreshold: 10,
          spikePercentage: 30,
        },
      });

      await Settings.create({
        companyId: company._id,
        companyName: companyName,
        zones: ['Default Zone'],
      });

      isFirstUser = true;
    }

    if (!company) {
      return NextResponse.json({ error: 'No company exists. Provide a company name.' }, { status: 400 });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: isFirstUser ? 'super_admin' : role || 'data_entry',
      companyId: company._id,
    });

    const token = generateToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      companyId: company._id.toString(),
      name: user.name,
    });

    await createAuditLog({
      companyId: company._id.toString(),
      userId: user._id.toString(),
      userName: user.name,
      action: 'USER_REGISTERED',
      entity: 'User',
      entityId: user._id.toString(),
      newValue: { name, email, role: user.role },
    });

    const response = NextResponse.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: company._id,
      },
      token,
    });

    response.cookies.set('stockpulse_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
