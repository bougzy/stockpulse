import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import WeeklyReport from '@/models/WeeklyReport';
import Company from '@/models/Company';
import InventoryLedger from '@/models/InventoryLedger';
import { createAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { calculateStockTotals, validateReport, getWeekDateRange } from '@/lib/intelligence';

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

    const companyId = searchParams.get('companyId');
    if (companyId) query.companyId = companyId;

    const year = searchParams.get('year');
    if (year) query.year = parseInt(year, 10);

    const weekNumber = searchParams.get('weekNumber');
    if (weekNumber) query.weekNumber = parseInt(weekNumber, 10);

    const status = searchParams.get('status');
    if (status) query.status = status;

    const zone = searchParams.get('zone');
    if (zone) query.zone = zone;

    const [reports, total] = await Promise.all([
      WeeklyReport.find(query)
        .sort({ year: -1, weekNumber: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      WeeklyReport.countDocuments(query),
    ]);

    return NextResponse.json({
      reports,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Reports GET error:', error);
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

    // Handle cloning from an existing report
    if (body.cloneFromId) {
      const sourceReport = await WeeklyReport.findById(body.cloneFromId).lean();
      if (!sourceReport) {
        return NextResponse.json({ error: 'Source report not found' }, { status: 404 });
      }

      if (sourceReport.companyId.toString() !== authUser.companyId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      const clonedReport = await WeeklyReport.create({
        companyId: authUser.companyId,
        zone: body.zone || sourceReport.zone,
        weekNumber: body.weekNumber || sourceReport.weekNumber,
        year: body.year || sourceReport.year,
        dateRangeStart: body.dateRangeStart || sourceReport.dateRangeStart,
        dateRangeEnd: body.dateRangeEnd || sourceReport.dateRangeEnd,
        preparedBy: authUser.userId,
        preparedByName: authUser.name,
        status: 'draft',
        supplyEntries: sourceReport.supplyEntries,
        stock: sourceReport.stock,
        customFields: sourceReport.customFields || [],
        warnings: [],
      });

      await createAuditLog({
        companyId: authUser.companyId,
        userId: authUser.userId,
        userName: authUser.name,
        action: 'REPORT_CLONED',
        entity: 'WeeklyReport',
        entityId: clonedReport._id.toString(),
        newValue: { clonedFromId: body.cloneFromId },
      });

      return NextResponse.json({ report: clonedReport }, { status: 201 });
    }

    // Validate required fields
    const { zone, weekNumber, year, supplyEntries, stock } = body;
    if (!zone || !weekNumber || !year) {
      return NextResponse.json(
        { error: 'Zone, weekNumber, and year are required' },
        { status: 400 }
      );
    }

    if (!stock || stock.openingStock === undefined) {
      return NextResponse.json(
        { error: 'Stock data with openingStock is required' },
        { status: 400 }
      );
    }

    // Get company settings for validation thresholds
    const company = await Company.findById(authUser.companyId).lean();
    const settings = company?.settings || {
      lowStockThreshold: 50,
      varianceThreshold: 10,
      spikePercentage: 30,
    };

    // Calculate stock totals using intelligence engine
    const totals = calculateStockTotals(
      stock.openingStock,
      stock.adjustment || 0,
      supplyEntries || [],
      stock.totalEmpties || 0,
      stock.manualClosingStock
    );

    const stockSection = {
      openingStock: stock.openingStock,
      adjustment: stock.adjustment || 0,
      totalSupplied: totals.totalSupplied,
      expectedClosingStock: totals.expectedClosingStock,
      manualClosingStock: stock.manualClosingStock,
      totalEmpties: totals.totalEmpties,
      variance: totals.variance,
    };

    // Get date range for the week
    const dateRange = getWeekDateRange(weekNumber, year);

    // Build the report object for validation
    const reportData = {
      companyId: authUser.companyId,
      zone,
      weekNumber,
      year,
      dateRangeStart: body.dateRangeStart || dateRange.start,
      dateRangeEnd: body.dateRangeEnd || dateRange.end,
      preparedBy: authUser.userId,
      preparedByName: authUser.name,
      status: 'draft' as const,
      supplyEntries: supplyEntries || [],
      stock: stockSection,
      customFields: body.customFields || [],
      warnings: [] as string[],
    };

    // Fetch previous reports for trend validation
    const previousReports = await WeeklyReport.find({
      companyId: authUser.companyId,
      zone,
      year,
      weekNumber: { $lt: weekNumber },
    })
      .sort({ weekNumber: -1 })
      .limit(4)
      .lean();

    // Validate report using intelligence engine
    const prevReportObjs = previousReports.map((r) => ({ ...r, _id: String(r._id) }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const warnings = validateReport(reportData as any, prevReportObjs as any, settings);
    reportData.warnings = warnings.map((w) => w.message);

    // Create the report
    const report = await WeeklyReport.create(reportData);

    // Create audit log
    await createAuditLog({
      companyId: authUser.companyId,
      userId: authUser.userId,
      userName: authUser.name,
      action: 'REPORT_CREATED',
      entity: 'WeeklyReport',
      entityId: report._id.toString(),
      newValue: { zone, weekNumber, year, status: 'draft' },
    });

    // Create notifications for warnings
    const warningItems = warnings.filter((w) => w.type === 'warning' || w.type === 'error');
    for (const warning of warningItems) {
      const notificationType = warning.message.toLowerCase().includes('low stock')
        ? 'low_stock'
        : warning.message.toLowerCase().includes('variance')
          ? 'mismatch'
          : warning.message.toLowerCase().includes('spike') ||
              warning.message.toLowerCase().includes('unusually')
            ? 'abnormal_trend'
            : 'mismatch';

      await createNotification({
        companyId: authUser.companyId,
        type: notificationType,
        title: `Report Warning: W${weekNumber}/${year} - ${zone}`,
        message: warning.message,
        metadata: {
          reportId: report._id.toString(),
          zone,
          weekNumber,
          year,
          warningType: warning.type,
          field: warning.field,
        },
      });
    }

    // Create inventory ledger entry
    await InventoryLedger.create({
      companyId: authUser.companyId,
      zone,
      weekNumber,
      year,
      reportId: report._id,
      openingStock: stockSection.openingStock,
      adjustment: stockSection.adjustment,
      totalSupplied: stockSection.totalSupplied,
      closingStock: stockSection.manualClosingStock ?? stockSection.expectedClosingStock,
      empties: stockSection.totalEmpties,
      variance: stockSection.variance,
    });

    return NextResponse.json({ report, warnings }, { status: 201 });
  } catch (error) {
    console.error('Reports POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
