/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Seed script for StockPulse demo data
 * Run: npx tsx scripts/seed.ts
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://stockpulse:stockpulse@stockpulse.k7rlq2w.mongodb.net/stockpulse';

async function seed() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  console.log('Connected.');

  const db = mongoose.connection.db;

  // Clear existing data
  const collections = ['users', 'companies', 'locations', 'weeklyreports', 'inventoryledgers', 'auditlogs', 'notifications', 'settings'];
  for (const col of collections) {
    try {
      await db.collection(col).drop();
    } catch {
      // Collection may not exist
    }
  }
  console.log('Cleared existing data.');

  // Create company
  const companyResult = await db.collection('companies').insertOne({
    name: 'StockPulse Demo Co.',
    zones: ['North Zone', 'South Zone', 'Central Zone'],
    settings: {
      lowStockThreshold: 50,
      varianceThreshold: 10,
      spikePercentage: 30,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const companyId = companyResult.insertedId;
  console.log('Created company:', companyId.toString());

  // Create settings
  await db.collection('settings').insertOne({
    companyId,
    companyName: 'StockPulse Demo Co.',
    zones: ['North Zone', 'South Zone', 'Central Zone'],
    lowStockThreshold: 50,
    varianceThreshold: 10,
    spikePercentage: 30,
    notificationEnabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Create users
  const hashedPassword = await bcrypt.hash('password123', 12);
  const users = [
    { name: 'Admin User', email: 'admin@demo.com', role: 'super_admin' },
    { name: 'Jane Manager', email: 'manager@demo.com', role: 'manager' },
    { name: 'Bob Entry', email: 'entry@demo.com', role: 'data_entry' },
    { name: 'Carol Auditor', email: 'auditor@demo.com', role: 'auditor' },
  ];

  const userIds: Record<string, typeof mongoose.Types.ObjectId> = {};
  for (const u of users) {
    const result = await db.collection('users').insertOne({
      ...u,
      password: hashedPassword,
      companyId,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    userIds[u.email] = result.insertedId;
  }
  console.log('Created users:', Object.keys(userIds).length);

  // Create locations
  const locationData = [
    { name: 'Warehouse A', zone: 'North Zone' },
    { name: 'Warehouse B', zone: 'North Zone' },
    { name: 'Distribution Center 1', zone: 'South Zone' },
    { name: 'Distribution Center 2', zone: 'South Zone' },
    { name: 'Main Depot', zone: 'Central Zone' },
    { name: 'Sub Depot', zone: 'Central Zone' },
    { name: 'Outlet North', zone: 'North Zone' },
    { name: 'Outlet South', zone: 'South Zone' },
    { name: 'Central Store', zone: 'Central Zone' },
    { name: 'Express Hub', zone: 'Central Zone' },
  ];

  const locationIds: typeof mongoose.Types.ObjectId[] = [];
  for (const loc of locationData) {
    const result = await db.collection('locations').insertOne({
      ...loc,
      companyId,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    locationIds.push(result.insertedId);
  }
  console.log('Created locations:', locationIds.length);

  // Create weekly reports for the last 8 weeks
  const adminId = userIds['admin@demo.com'];
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();

  function getWeekNumber(d: Date) {
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  }

  const currentWeek = getWeekNumber(currentDate);
  let previousClosing = 500; // Starting stock

  for (let w = 0; w < 8; w++) {
    const weekNum = currentWeek - 7 + w;
    if (weekNum < 1) continue;

    const weekDate = new Date(currentYear, 0, 1 + (weekNum - 1) * 7);
    const weekEnd = new Date(weekDate);
    weekEnd.setDate(weekEnd.getDate() + 6);

    const openingStock = previousClosing;
    const adjustment = Math.floor(Math.random() * 20) - 5; // -5 to +15

    // Random supply entries
    const supplyEntries = locationData.slice(0, 5 + Math.floor(Math.random() * 5)).map((loc, i) => ({
      locationId: locationIds[i],
      locationName: loc.name,
      quantity: 20 + Math.floor(Math.random() * 80),
      notes: Math.random() > 0.7 ? 'Regular delivery' : undefined,
    }));

    const totalSupplied = supplyEntries.reduce((s, e) => s + e.quantity, 0);
    const expectedClosingStock = openingStock + adjustment - totalSupplied;
    const manualClosingStock = expectedClosingStock + (Math.random() > 0.8 ? Math.floor(Math.random() * 5) - 2 : 0);
    const variance = manualClosingStock - expectedClosingStock;
    const totalEmpties = Math.floor(totalSupplied * 0.1) + Math.floor(Math.random() * 10);

    const status = w < 6 ? 'locked' : w === 6 ? 'approved' : 'draft';

    const reportResult = await db.collection('weeklyreports').insertOne({
      companyId,
      zone: 'Central Zone',
      weekNumber: weekNum,
      year: currentYear,
      dateRangeStart: weekDate,
      dateRangeEnd: weekEnd,
      preparedBy: adminId,
      preparedByName: 'Admin User',
      approvedBy: status !== 'draft' ? adminId : undefined,
      approvedByName: status !== 'draft' ? 'Admin User' : undefined,
      status,
      supplyEntries,
      stock: {
        openingStock,
        adjustment,
        totalSupplied,
        expectedClosingStock,
        manualClosingStock,
        totalEmpties,
        variance,
      },
      customFields: [],
      warnings: variance !== 0 ? [`Inventory variance of ${variance} detected.`] : [],
      createdAt: weekDate,
      updatedAt: weekDate,
    });

    // Create ledger entry
    await db.collection('inventoryledgers').insertOne({
      companyId,
      zone: 'Central Zone',
      weekNumber: weekNum,
      year: currentYear,
      reportId: reportResult.insertedId,
      openingStock,
      adjustment,
      totalSupplied,
      closingStock: manualClosingStock,
      empties: totalEmpties,
      variance,
      createdAt: weekDate,
      updatedAt: weekDate,
    });

    previousClosing = manualClosingStock;
  }
  console.log('Created 8 weeks of reports and ledger entries.');

  // Create some notifications
  const notificationTypes = [
    { type: 'low_stock', title: 'Low Stock Warning', message: 'Central Zone stock is below threshold (50 units).' },
    { type: 'mismatch', title: 'Inventory Mismatch', message: 'Variance of 3 detected in Week ' + (currentWeek - 1) + ' report.' },
    { type: 'approval_pending', title: 'Report Pending Approval', message: 'Week ' + currentWeek + ' draft report is awaiting approval.' },
    { type: 'abnormal_trend', title: 'Supply Spike Detected', message: 'Supply increased by 35% compared to 4-week average.' },
    { type: 'missing_report', title: 'Missing Weekly Report', message: 'No report submitted for South Zone this week.' },
  ];

  for (const notif of notificationTypes) {
    await db.collection('notifications').insertOne({
      companyId,
      type: notif.type,
      title: notif.title,
      message: notif.message,
      isRead: Math.random() > 0.5,
      createdAt: new Date(Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000)),
    });
  }
  console.log('Created notifications.');

  // Create audit logs
  const auditActions = [
    { action: 'USER_LOGIN', entity: 'User', entityId: adminId.toString() },
    { action: 'REPORT_CREATED', entity: 'WeeklyReport', entityId: 'demo' },
    { action: 'REPORT_APPROVED', entity: 'WeeklyReport', entityId: 'demo' },
    { action: 'SETTINGS_UPDATED', entity: 'Settings', entityId: 'demo' },
    { action: 'LOCATION_CREATED', entity: 'Location', entityId: locationIds[0].toString() },
  ];

  for (const audit of auditActions) {
    await db.collection('auditlogs').insertOne({
      companyId,
      userId: adminId,
      userName: 'Admin User',
      ...audit,
      timestamp: new Date(Date.now() - Math.floor(Math.random() * 14 * 24 * 60 * 60 * 1000)),
    });
  }
  console.log('Created audit logs.');

  console.log('\n=== SEED COMPLETE ===');
  console.log('Login credentials:');
  console.log('  Admin:   admin@demo.com / password123');
  console.log('  Manager: manager@demo.com / password123');
  console.log('  Entry:   entry@demo.com / password123');
  console.log('  Auditor: auditor@demo.com / password123');
  console.log('=====================\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
