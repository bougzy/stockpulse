import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { verifyPassword, generateToken } from '@/lib/auth';
import { createAuditLog } from '@/lib/audit';

const loginAttempts = new Map<string, { count: number; lastAttempt: number }>();

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    // Rate limiting
    const key = email.toLowerCase();
    const attempts = loginAttempts.get(key);
    if (attempts && attempts.count >= 5 && Date.now() - attempts.lastAttempt < 15 * 60 * 1000) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again in 15 minutes.' },
        { status: 429 }
      );
    }

    await connectDB();

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !user.isActive) {
      loginAttempts.set(key, {
        count: (attempts?.count || 0) + 1,
        lastAttempt: Date.now(),
      });
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      loginAttempts.set(key, {
        count: (attempts?.count || 0) + 1,
        lastAttempt: Date.now(),
      });
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Clear login attempts on success
    loginAttempts.delete(key);

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    const token = generateToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      companyId: user.companyId.toString(),
      name: user.name,
    });

    await createAuditLog({
      companyId: user.companyId.toString(),
      userId: user._id.toString(),
      userName: user.name,
      action: 'USER_LOGIN',
      entity: 'User',
      entityId: user._id.toString(),
    });

    const response = NextResponse.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      },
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
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
