import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import WeeklyReport from '@/models/WeeklyReport';
import Location from '@/models/Location';
import InventoryLedger from '@/models/InventoryLedger';

export async function GET() {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const companyId = authUser.companyId;

    // Get current month boundaries
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    // Total current stock: sum of closing stock from the most recent ledger entry per zone
    const objectId = new mongoose.Types.ObjectId(companyId);

    const latestLedgerByZone = await InventoryLedger.aggregate([
      { $match: { companyId: objectId } },
      { $sort: { year: -1, weekNumber: -1 } },
      {
        $group: {
          _id: '$zone',
          closingStock: { $first: '$closingStock' },
          variance: { $first: '$variance' },
        },
      },
    ]);

    const totalStock = latestLedgerByZone.reduce(
      (sum: number, entry: { closingStock: number }) => sum + entry.closingStock,
      0
    );

    // Total supplied this month: sum of totalSupplied from reports created this month
    const suppliedThisMonth = await WeeklyReport.aggregate([
      {
        $match: {
          companyId: objectId,
          createdAt: { $gte: monthStart, $lte: monthEnd },
        },
      },
      {
        $group: {
          _id: null,
          totalSupplied: { $sum: '$stock.totalSupplied' },
        },
      },
    ]);

    const totalSupplied = suppliedThisMonth.length > 0 ? suppliedThisMonth[0].totalSupplied : 0;

    // Active locations count
    const activeLocations = await Location.countDocuments({
      companyId,
      isActive: true,
    });

    // Variance alerts: count of zones where the most recent variance exceeds threshold
    const varianceAlerts = latestLedgerByZone.filter(
      (entry: { variance: number }) => Math.abs(entry.variance) > 0
    ).length;

    return NextResponse.json({
      totalStock,
      totalSupplied,
      activeLocations,
      varianceAlerts,
    });
  } catch (error) {
    console.error('Inventory GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
