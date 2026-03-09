import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import InventoryLedger from '@/models/InventoryLedger';

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = { companyId: authUser.companyId };

    const year = searchParams.get('year');
    if (year) query.year = parseInt(year, 10);

    const zone = searchParams.get('zone');
    if (zone) query.zone = zone;

    const [entries, total] = await Promise.all([
      InventoryLedger.find(query)
        .sort({ year: -1, weekNumber: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      InventoryLedger.countDocuments(query),
    ]);

    return NextResponse.json({
      entries,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Inventory Ledger GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
