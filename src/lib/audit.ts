import { connectDB } from './db';
import AuditLog from '@/models/AuditLog';

export async function createAuditLog(params: {
  companyId: string;
  userId: string;
  userName: string;
  action: string;
  entity: string;
  entityId: string;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
}) {
  await connectDB();
  return AuditLog.create({
    ...params,
    timestamp: new Date(),
  });
}

export async function getAuditLogs(
  companyId: string,
  options: {
    entity?: string;
    entityId?: string;
    userId?: string;
    limit?: number;
    skip?: number;
  } = {}
) {
  await connectDB();
  const query: Record<string, unknown> = { companyId };

  if (options.entity) query.entity = options.entity;
  if (options.entityId) query.entityId = options.entityId;
  if (options.userId) query.userId = options.userId;

  return AuditLog.find(query)
    .sort({ timestamp: -1 })
    .skip(options.skip || 0)
    .limit(options.limit || 50)
    .lean();
}
