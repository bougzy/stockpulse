import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import WeeklyReport from '@/models/WeeklyReport';
import InventoryLedger from '@/models/InventoryLedger';
import { getWeekNumber } from '@/lib/intelligence';

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const zone = searchParams.get('zone');
    const companyId = new mongoose.Types.ObjectId(authUser.companyId);

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentWeek = getWeekNumber(now);

    // --- Weekly Trends (last 12 weeks) ---
    // Calculate the range of weeks to query. Handle year boundary crossing.
    const weeklyTrendQuery: Record<string, unknown> = { companyId };
    if (zone) weeklyTrendQuery.zone = zone;

    let startWeek = currentWeek - 11;
    let startYear = currentYear;
    if (startWeek <= 0) {
      startWeek = 52 + startWeek;
      startYear = currentYear - 1;
    }

    if (startYear === currentYear) {
      weeklyTrendQuery.year = currentYear;
      weeklyTrendQuery.weekNumber = { $gte: startWeek, $lte: currentWeek };
    } else {
      weeklyTrendQuery.$or = [
        { year: startYear, weekNumber: { $gte: startWeek } },
        { year: currentYear, weekNumber: { $lte: currentWeek } },
      ];
    }

    const weeklyTrendData = await InventoryLedger.aggregate([
      { $match: weeklyTrendQuery },
      {
        $group: {
          _id: { year: '$year', weekNumber: '$weekNumber' },
          totalSupplied: { $sum: '$totalSupplied' },
          closingStock: { $sum: '$closingStock' },
          openingStock: { $sum: '$openingStock' },
          variance: { $sum: '$variance' },
        },
      },
      { $sort: { '_id.year': 1, '_id.weekNumber': 1 } },
    ]);

    const weeklyTrends = weeklyTrendData.map((entry) => ({
      year: entry._id.year,
      week: entry._id.weekNumber,
      supplied: entry.totalSupplied,
      stock: entry.closingStock,
      openingStock: entry.openingStock,
      variance: entry.variance,
    }));

    // --- Location Supply Trends ---
    // Top locations by total supply for the current year
    const locationTrendQuery: Record<string, unknown> = {
      companyId,
      year: currentYear,
    };
    if (zone) locationTrendQuery.zone = zone;

    const locationSupplyTrends = await WeeklyReport.aggregate([
      { $match: locationTrendQuery },
      { $unwind: '$supplyEntries' },
      {
        $group: {
          _id: '$supplyEntries.locationName',
          totalQuantity: { $sum: '$supplyEntries.quantity' },
          entryCount: { $sum: 1 },
        },
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: 10 },
      {
        $project: {
          locationName: '$_id',
          totalQuantity: 1,
          entryCount: 1,
          _id: 0,
        },
      },
    ]);

    // --- Stock Movement Data ---
    // Monthly aggregation of openingStock, totalSupplied, closingStock for the current year
    const stockMovementData = await InventoryLedger.aggregate([
      {
        $match: {
          companyId,
          year: currentYear,
          ...(zone ? { zone } : {}),
        },
      },
      {
        $addFields: {
          // Approximate month from week number: (weekNumber - 1) / 4.33 roughly maps to month
          month: { $ceil: { $divide: ['$weekNumber', 4.33] } },
        },
      },
      {
        $group: {
          _id: '$month',
          totalOpeningStock: { $sum: '$openingStock' },
          totalSupplied: { $sum: '$totalSupplied' },
          totalClosingStock: { $sum: '$closingStock' },
          totalVariance: { $sum: '$variance' },
          totalEmpties: { $sum: '$empties' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const stockMovement = stockMovementData.map((entry) => ({
      month: Math.min(entry._id, 12),
      openingStock: entry.totalOpeningStock,
      supplied: entry.totalSupplied,
      closingStock: entry.totalClosingStock,
      variance: entry.totalVariance,
      empties: entry.totalEmpties,
    }));

    // --- Year-to-Date Summary ---
    const ytdQuery: Record<string, unknown> = {
      companyId,
      year: currentYear,
    };
    if (zone) ytdQuery.zone = zone;

    const ytdData = await InventoryLedger.aggregate([
      { $match: ytdQuery },
      {
        $group: {
          _id: null,
          totalSupplied: { $sum: '$totalSupplied' },
          totalVariance: { $sum: '$variance' },
          totalEmpties: { $sum: '$empties' },
          reportCount: { $sum: 1 },
          avgClosingStock: { $avg: '$closingStock' },
        },
      },
    ]);

    const latestLedger = await InventoryLedger.findOne(ytdQuery)
      .sort({ year: -1, weekNumber: -1 })
      .lean();

    const yearToDate = {
      totalSupplied: ytdData.length > 0 ? ytdData[0].totalSupplied : 0,
      totalVariance: ytdData.length > 0 ? ytdData[0].totalVariance : 0,
      totalEmpties: ytdData.length > 0 ? ytdData[0].totalEmpties : 0,
      reportCount: ytdData.length > 0 ? ytdData[0].reportCount : 0,
      avgClosingStock: ytdData.length > 0 ? Math.round(ytdData[0].avgClosingStock) : 0,
      currentStock: latestLedger?.closingStock || 0,
      currentWeek,
      year: currentYear,
    };

    return NextResponse.json({
      weeklyTrends,
      locationSupplyTrends,
      stockMovement,
      yearToDate,
    });
  } catch (error) {
    console.error('Analytics GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
