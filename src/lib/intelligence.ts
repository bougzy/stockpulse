import { ValidationWarning, IWeeklyReport, ISupplyEntry } from '@/types';

export function calculateStockTotals(
  openingStock: number,
  adjustment: number,
  supplyEntries: ISupplyEntry[],
  totalEmpties: number,
  manualClosingStock?: number
) {
  const totalSupplied = supplyEntries.reduce((sum, e) => sum + (e.quantity || 0), 0);
  const expectedClosingStock = openingStock + adjustment - totalSupplied;
  const closingStock = manualClosingStock ?? expectedClosingStock;
  const variance = closingStock - expectedClosingStock;

  return {
    totalSupplied,
    expectedClosingStock,
    closingStock,
    variance,
    totalEmpties,
  };
}

export function validateReport(
  report: Partial<IWeeklyReport>,
  previousReports: Partial<IWeeklyReport>[] = [],
  settings: { lowStockThreshold: number; varianceThreshold: number; spikePercentage: number } = {
    lowStockThreshold: 50,
    varianceThreshold: 10,
    spikePercentage: 30,
  }
): ValidationWarning[] {
  const warnings: ValidationWarning[] = [];
  const stock = report.stock;

  if (!stock) return warnings;

  // Negative stock check
  if (stock.expectedClosingStock < 0) {
    warnings.push({
      type: 'error',
      message: 'Expected closing stock is negative. Check supply quantities or opening stock.',
      field: 'expectedClosingStock',
    });
  }

  // Low stock warning
  if (stock.expectedClosingStock < settings.lowStockThreshold && stock.expectedClosingStock >= 0) {
    warnings.push({
      type: 'warning',
      message: `Low stock alert: Expected closing stock (${stock.expectedClosingStock}) is below threshold (${settings.lowStockThreshold}).`,
      field: 'expectedClosingStock',
    });
  }

  // Variance check
  if (Math.abs(stock.variance) > settings.varianceThreshold) {
    warnings.push({
      type: 'warning',
      message: `Inventory variance of ${stock.variance} exceeds threshold of ${settings.varianceThreshold}.`,
      field: 'variance',
    });
  }

  // Arithmetic validation
  const expectedCalc = stock.openingStock + stock.adjustment - stock.totalSupplied;
  if (stock.expectedClosingStock !== expectedCalc) {
    warnings.push({
      type: 'error',
      message: `Arithmetic mismatch: Opening(${stock.openingStock}) + Adjustment(${stock.adjustment}) - Supplied(${stock.totalSupplied}) should equal ${expectedCalc}, but got ${stock.expectedClosingStock}.`,
      field: 'expectedClosingStock',
    });
  }

  // Supply entry validation
  if (report.supplyEntries) {
    const totalEntryQty = report.supplyEntries.reduce((s, e) => s + e.quantity, 0);
    if (totalEntryQty !== stock.totalSupplied) {
      warnings.push({
        type: 'error',
        message: `Total supply entries (${totalEntryQty}) does not match stock total supplied (${stock.totalSupplied}).`,
        field: 'totalSupplied',
      });
    }

    // Zero quantity entries
    const zeroEntries = report.supplyEntries.filter((e) => e.quantity === 0);
    if (zeroEntries.length > 0) {
      warnings.push({
        type: 'info',
        message: `${zeroEntries.length} location(s) have zero supply quantity.`,
      });
    }
  }

  // Week-over-week comparison
  if (previousReports.length > 0) {
    const prevReport = previousReports[0];

    // Supply spike detection
    if (prevReport.stock && stock.totalSupplied > 0 && prevReport.stock.totalSupplied > 0) {
      const changePercent =
        ((stock.totalSupplied - prevReport.stock.totalSupplied) / prevReport.stock.totalSupplied) *
        100;
      if (changePercent > settings.spikePercentage) {
        warnings.push({
          type: 'warning',
          message: `Supply spike detected: ${changePercent.toFixed(1)}% increase from last week (${prevReport.stock.totalSupplied} → ${stock.totalSupplied}).`,
        });
      }
      if (changePercent < -settings.spikePercentage) {
        warnings.push({
          type: 'info',
          message: `Supply drop detected: ${Math.abs(changePercent).toFixed(1)}% decrease from last week.`,
        });
      }
    }

    // Missing recurring locations
    if (prevReport.supplyEntries && report.supplyEntries) {
      const currentLocations = new Set(report.supplyEntries.map((e) => e.locationName));
      const missingLocations = prevReport.supplyEntries
        .filter((e) => !currentLocations.has(e.locationName) && e.quantity > 0)
        .map((e) => e.locationName);

      if (missingLocations.length > 0) {
        warnings.push({
          type: 'warning',
          message: `Missing recurring locations from last week: ${missingLocations.join(', ')}.`,
        });
      }
    }
  }

  // Multi-week trend analysis (last 4 weeks)
  if (previousReports.length >= 3) {
    const recentSupplies = previousReports
      .slice(0, 4)
      .map((r) => r.stock?.totalSupplied || 0);
    const avgSupply = recentSupplies.reduce((s, v) => s + v, 0) / recentSupplies.length;

    if (stock.totalSupplied > avgSupply * 1.5) {
      warnings.push({
        type: 'warning',
        message: `Current supply (${stock.totalSupplied}) is unusually high compared to 4-week average (${avgSupply.toFixed(0)}).`,
      });
    }

    const recentClosing = previousReports
      .slice(0, 4)
      .map((r) => r.stock?.expectedClosingStock || 0);
    const avgClosing = recentClosing.reduce((s, v) => s + v, 0) / recentClosing.length;

    if (stock.expectedClosingStock > avgClosing * 2 && avgClosing > 0) {
      warnings.push({
        type: 'info',
        message: `Stock unusually high compared to last 4 weeks average (${avgClosing.toFixed(0)}).`,
      });
    }
  }

  return warnings;
}

export function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function getWeekDateRange(weekNumber: number, year: number): { start: Date; end: Date } {
  const jan1 = new Date(year, 0, 1);
  const days = (weekNumber - 1) * 7;
  const start = new Date(jan1.getTime() + days * 86400000);
  const dayOfWeek = start.getDay();
  const diff = start.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
  start.setDate(diff);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start, end };
}
