import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { IWeeklyReport } from '@/types';

export function exportToCSV(report: IWeeklyReport, companyName: string): string {
  const lines: string[] = [];
  lines.push(`Company,${companyName}`);
  lines.push(`Zone,${report.zone}`);
  lines.push(`Week,${report.weekNumber}`);
  lines.push(`Year,${report.year}`);
  lines.push(`Date Range,${report.dateRangeStart} to ${report.dateRangeEnd}`);
  lines.push(`Prepared By,${report.preparedByName}`);
  lines.push(`Status,${report.status}`);
  lines.push('');
  lines.push('Location,Quantity,Notes');
  report.supplyEntries.forEach((entry) => {
    lines.push(
      `"${entry.locationName}",${entry.quantity},"${entry.notes || ''}"`
    );
  });
  lines.push('');
  lines.push('Stock Summary');
  lines.push(`Opening Stock,${report.stock.openingStock}`);
  lines.push(`Adjustment,${report.stock.adjustment}`);
  lines.push(`Total Supplied,${report.stock.totalSupplied}`);
  lines.push(`Expected Closing Stock,${report.stock.expectedClosingStock}`);
  if (report.stock.manualClosingStock !== undefined) {
    lines.push(`Manual Closing Stock,${report.stock.manualClosingStock}`);
  }
  lines.push(`Total Empties,${report.stock.totalEmpties}`);
  lines.push(`Variance,${report.stock.variance}`);

  return lines.join('\n');
}

export function exportToExcel(report: IWeeklyReport, companyName: string): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  const headerData = [
    ['Company', companyName],
    ['Zone', report.zone],
    ['Week', report.weekNumber],
    ['Year', report.year],
    ['Date Range', `${report.dateRangeStart} to ${report.dateRangeEnd}`],
    ['Prepared By', report.preparedByName],
    ['Status', report.status],
    [],
    ['Supply Entries'],
    ['Location', 'Quantity', 'Notes'],
  ];

  report.supplyEntries.forEach((entry) => {
    headerData.push([entry.locationName, entry.quantity as unknown as string, entry.notes || '']);
  });

  headerData.push(
    [],
    ['Stock Summary'],
    ['Opening Stock', report.stock.openingStock as unknown as string],
    ['Adjustment', report.stock.adjustment as unknown as string],
    ['Total Supplied', report.stock.totalSupplied as unknown as string],
    ['Expected Closing Stock', report.stock.expectedClosingStock as unknown as string],
    ['Total Empties', report.stock.totalEmpties as unknown as string],
    ['Variance', report.stock.variance as unknown as string]
  );

  const ws = XLSX.utils.aoa_to_sheet(headerData);
  XLSX.utils.book_append_sheet(wb, ws, 'Weekly Report');

  return wb;
}

export function exportToPDF(
  report: IWeeklyReport,
  companyName: string,
  logoBase64?: string
): jsPDF {
  const doc = new jsPDF();
  let yPos = 20;

  // Header with logo
  if (logoBase64) {
    try {
      doc.addImage(logoBase64, 'PNG', 14, 10, 30, 30);
      yPos = 15;
    } catch {
      // Skip logo if invalid
    }
  }

  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text(companyName, logoBase64 ? 50 : 14, yPos);
  yPos += 8;

  doc.setFontSize(14);
  doc.setFont('helvetica', 'normal');
  doc.text('Weekly Supply Report', logoBase64 ? 50 : 14, yPos);
  yPos += 12;

  // Report details
  doc.setFontSize(10);
  const details = [
    `Zone: ${report.zone}`,
    `Week: ${report.weekNumber} | Year: ${report.year}`,
    `Date Range: ${report.dateRangeStart} to ${report.dateRangeEnd}`,
    `Prepared By: ${report.preparedByName}`,
    `Status: ${report.status.toUpperCase()}`,
  ];
  if (report.approvedByName) {
    details.push(`Approved By: ${report.approvedByName}`);
  }

  details.forEach((line) => {
    doc.text(line, 14, yPos);
    yPos += 6;
  });

  yPos += 4;

  // Supply entries table
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Supply Entries', 14, yPos);
  yPos += 2;

  autoTable(doc, {
    startY: yPos,
    head: [['#', 'Location', 'Quantity', 'Notes']],
    body: report.supplyEntries.map((entry, i) => [
      (i + 1).toString(),
      entry.locationName,
      entry.quantity.toString(),
      entry.notes || '-',
    ]),
    theme: 'grid',
    headStyles: { fillColor: [59, 47, 140], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [245, 243, 255] },
    styles: { fontSize: 9 },
  });

  yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // Stock summary
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Stock Summary', 14, yPos);
  yPos += 2;

  autoTable(doc, {
    startY: yPos,
    head: [['Metric', 'Value']],
    body: [
      ['Opening Stock', report.stock.openingStock.toString()],
      ['Adjustment', report.stock.adjustment.toString()],
      ['Total Supplied', report.stock.totalSupplied.toString()],
      ['Expected Closing Stock', report.stock.expectedClosingStock.toString()],
      ...(report.stock.manualClosingStock !== undefined
        ? [['Manual Closing Stock', report.stock.manualClosingStock.toString()]]
        : []),
      ['Total Empties', report.stock.totalEmpties.toString()],
      ['Variance', report.stock.variance.toString()],
    ],
    theme: 'grid',
    headStyles: { fillColor: [59, 47, 140], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9 },
  });

  yPos = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 15;

  // Signature section
  if (yPos > 250) {
    doc.addPage();
    yPos = 20;
  }

  doc.setFontSize(10);
  doc.text('Prepared By: ________________________', 14, yPos);
  doc.text('Approved By: ________________________', 110, yPos);
  yPos += 8;
  doc.text('Date: ________________________', 14, yPos);
  doc.text('Date: ________________________', 110, yPos);

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${companyName} | Weekly Report W${report.weekNumber}/${report.year} | Page ${i} of ${pageCount}`,
      14,
      doc.internal.pageSize.height - 10
    );
  }

  return doc;
}
