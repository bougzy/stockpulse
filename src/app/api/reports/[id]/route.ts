import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import WeeklyReport from '@/models/WeeklyReport';
import Company from '@/models/Company';
import InventoryLedger from '@/models/InventoryLedger';
import { createAuditLog } from '@/lib/audit';
import { calculateStockTotals, validateReport } from '@/lib/intelligence';

const VALID_STATUS_TRANSITIONS: Record<string, string[]> = {
  draft: ['approved'],
  approved: ['locked'],
  locked: [],
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const { id } = await params;
    const report = await WeeklyReport.findById(id).lean();

    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    if (report.companyId.toString() !== authUser.companyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ report });
  } catch (error) {
    console.error('Report GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const { id } = await params;
    const report = await WeeklyReport.findById(id);

    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    if (report.companyId.toString() !== authUser.companyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Locked reports cannot be updated
    if (report.status === 'locked') {
      return NextResponse.json(
        { error: 'Locked reports cannot be modified' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const oldValue = report.toObject();

    // Validate status transitions
    if (body.status && body.status !== report.status) {
      const allowedTransitions = VALID_STATUS_TRANSITIONS[report.status] || [];
      if (!allowedTransitions.includes(body.status)) {
        return NextResponse.json(
          {
            error: `Invalid status transition from '${report.status}' to '${body.status}'. Allowed: ${allowedTransitions.join(', ') || 'none'}`,
          },
          { status: 400 }
        );
      }

      // Track who approved the report
      if (body.status === 'approved') {
        report.approvedBy = authUser.userId as unknown as typeof report.approvedBy;
        report.approvedByName = authUser.name;
      }

      report.status = body.status;
    }

    // Update supply entries if provided
    if (body.supplyEntries !== undefined) {
      report.supplyEntries = body.supplyEntries;
    }

    // Update stock data and recalculate if stock fields are provided
    if (body.stock) {
      const openingStock = body.stock.openingStock ?? report.stock.openingStock;
      const adjustment = body.stock.adjustment ?? report.stock.adjustment;
      const totalEmpties = body.stock.totalEmpties ?? report.stock.totalEmpties;
      const manualClosingStock = body.stock.manualClosingStock ?? report.stock.manualClosingStock;

      const totals = calculateStockTotals(
        openingStock,
        adjustment,
        report.supplyEntries as unknown as { locationId: string; locationName: string; quantity: number; notes?: string }[],
        totalEmpties,
        manualClosingStock
      );

      report.stock.openingStock = openingStock;
      report.stock.adjustment = adjustment;
      report.stock.totalSupplied = totals.totalSupplied;
      report.stock.expectedClosingStock = totals.expectedClosingStock;
      report.stock.manualClosingStock = manualClosingStock;
      report.stock.totalEmpties = totals.totalEmpties;
      report.stock.variance = totals.variance;
    }

    // Update optional fields
    if (body.customFields !== undefined) {
      report.customFields = body.customFields;
    }

    if (body.zone) report.zone = body.zone;
    if (body.dateRangeStart) report.dateRangeStart = body.dateRangeStart;
    if (body.dateRangeEnd) report.dateRangeEnd = body.dateRangeEnd;

    // Re-validate report
    const company = await Company.findById(authUser.companyId).lean();
    const settings = company?.settings || {
      lowStockThreshold: 50,
      varianceThreshold: 10,
      spikePercentage: 30,
    };

    const previousReports = await WeeklyReport.find({
      companyId: authUser.companyId,
      zone: report.zone,
      year: report.year,
      weekNumber: { $lt: report.weekNumber },
    })
      .sort({ weekNumber: -1 })
      .limit(4)
      .lean();

    const reportObj = { ...report.toObject(), _id: report._id.toString() };
    const prevReportObjs = previousReports.map((r) => ({ ...r, _id: String(r._id) }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const warnings = validateReport(reportObj as any, prevReportObjs as any, settings);
    report.warnings = warnings.map((w) => w.message);

    await report.save();

    // Update corresponding inventory ledger entry
    await InventoryLedger.findOneAndUpdate(
      { reportId: report._id },
      {
        openingStock: report.stock.openingStock,
        adjustment: report.stock.adjustment,
        totalSupplied: report.stock.totalSupplied,
        closingStock: report.stock.manualClosingStock ?? report.stock.expectedClosingStock,
        empties: report.stock.totalEmpties,
        variance: report.stock.variance,
        zone: report.zone,
      }
    );

    // Create audit log
    await createAuditLog({
      companyId: authUser.companyId,
      userId: authUser.userId,
      userName: authUser.name,
      action: body.status && body.status !== oldValue.status ? 'REPORT_STATUS_CHANGED' : 'REPORT_UPDATED',
      entity: 'WeeklyReport',
      entityId: report._id.toString(),
      oldValue: {
        status: oldValue.status,
        stock: oldValue.stock,
      },
      newValue: {
        status: report.status,
        stock: report.stock,
      },
    });

    return NextResponse.json({ report, warnings });
  } catch (error) {
    console.error('Report PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const { id } = await params;
    const report = await WeeklyReport.findById(id);

    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    if (report.companyId.toString() !== authUser.companyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Only draft reports can be deleted
    if (report.status !== 'draft') {
      return NextResponse.json(
        { error: 'Only draft reports can be deleted' },
        { status: 400 }
      );
    }

    // Delete associated inventory ledger entry
    await InventoryLedger.deleteOne({ reportId: report._id });

    // Delete the report
    await WeeklyReport.findByIdAndDelete(id);

    // Create audit log
    await createAuditLog({
      companyId: authUser.companyId,
      userId: authUser.userId,
      userName: authUser.name,
      action: 'REPORT_DELETED',
      entity: 'WeeklyReport',
      entityId: id,
      oldValue: {
        zone: report.zone,
        weekNumber: report.weekNumber,
        year: report.year,
        status: report.status,
      },
    });

    return NextResponse.json({ message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Report DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
