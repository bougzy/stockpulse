import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import Settings from '@/models/Settings';
import Company from '@/models/Company';
import { createAuditLog } from '@/lib/audit';

export async function GET() {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    let settings = await Settings.findOne({ companyId: authUser.companyId }).lean();

    // If no settings exist, create default settings from the company record
    if (!settings) {
      const company = await Company.findById(authUser.companyId).lean();
      if (!company) {
        return NextResponse.json({ error: 'Company not found' }, { status: 404 });
      }

      settings = await Settings.create({
        companyId: authUser.companyId,
        companyName: company.name,
        logo: company.logo || undefined,
        zones: company.zones || [],
        lowStockThreshold: company.settings?.lowStockThreshold ?? 50,
        varianceThreshold: company.settings?.varianceThreshold ?? 10,
        spikePercentage: company.settings?.spikePercentage ?? 30,
        notificationEnabled: true,
      });
    }

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    await connectDB();

    const body = await request.json();

    const settings = await Settings.findOne({ companyId: authUser.companyId });
    if (!settings) {
      return NextResponse.json({ error: 'Settings not found' }, { status: 404 });
    }

    const oldValue: Record<string, unknown> = {
      companyName: settings.companyName,
      logo: settings.logo,
      zones: settings.zones,
      lowStockThreshold: settings.lowStockThreshold,
      varianceThreshold: settings.varianceThreshold,
      spikePercentage: settings.spikePercentage,
      notificationEnabled: settings.notificationEnabled,
    };

    // Update allowed fields
    if (body.companyName !== undefined) settings.companyName = body.companyName;
    if (body.logo !== undefined) settings.logo = body.logo;
    if (body.zones !== undefined) settings.zones = body.zones;
    if (body.lowStockThreshold !== undefined) settings.lowStockThreshold = body.lowStockThreshold;
    if (body.varianceThreshold !== undefined) settings.varianceThreshold = body.varianceThreshold;
    if (body.spikePercentage !== undefined) settings.spikePercentage = body.spikePercentage;
    if (body.notificationEnabled !== undefined) settings.notificationEnabled = body.notificationEnabled;

    await settings.save();

    // Also sync relevant fields back to the Company model
    await Company.findByIdAndUpdate(authUser.companyId, {
      name: settings.companyName,
      logo: settings.logo,
      zones: settings.zones,
      settings: {
        lowStockThreshold: settings.lowStockThreshold,
        varianceThreshold: settings.varianceThreshold,
        spikePercentage: settings.spikePercentage,
      },
    });

    const newValue: Record<string, unknown> = {
      companyName: settings.companyName,
      logo: settings.logo,
      zones: settings.zones,
      lowStockThreshold: settings.lowStockThreshold,
      varianceThreshold: settings.varianceThreshold,
      spikePercentage: settings.spikePercentage,
      notificationEnabled: settings.notificationEnabled,
    };

    await createAuditLog({
      companyId: authUser.companyId,
      userId: authUser.userId,
      userName: authUser.name,
      action: 'SETTINGS_UPDATED',
      entity: 'Settings',
      entityId: settings._id.toString(),
      oldValue,
      newValue,
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Settings PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
