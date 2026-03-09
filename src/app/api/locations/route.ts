import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import Location from '@/models/Location';
import { createAuditLog } from '@/lib/audit';

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const zone = searchParams.get('zone');

    const query: Record<string, unknown> = {
      companyId: authUser.companyId,
      isActive: true,
    };

    if (zone) query.zone = zone;

    const locations = await Location.find(query)
      .sort({ zone: 1, name: 1 })
      .lean();

    return NextResponse.json({ locations });
  } catch (error) {
    console.error('Locations GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const body = await request.json();
    const { name, zone } = body;

    if (!name || !zone) {
      return NextResponse.json(
        { error: 'Name and zone are required' },
        { status: 400 }
      );
    }

    // Check for duplicate location name within the same company and zone
    const existing = await Location.findOne({
      companyId: authUser.companyId,
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') },
      zone,
    });

    if (existing) {
      return NextResponse.json(
        { error: 'A location with this name already exists in the specified zone' },
        { status: 409 }
      );
    }

    const location = await Location.create({
      name: name.trim(),
      zone: zone.trim(),
      companyId: authUser.companyId,
      isActive: true,
    });

    await createAuditLog({
      companyId: authUser.companyId,
      userId: authUser.userId,
      userName: authUser.name,
      action: 'LOCATION_CREATED',
      entity: 'Location',
      entityId: location._id.toString(),
      newValue: { name: location.name, zone: location.zone },
    });

    return NextResponse.json({ location }, { status: 201 });
  } catch (error) {
    console.error('Locations POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
