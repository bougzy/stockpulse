import { connectDB } from './db';
import Notification from '@/models/Notification';
import { NotificationType } from '@/types';

export async function createNotification(params: {
  companyId: string;
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}) {
  await connectDB();
  return Notification.create(params);
}

export async function getNotifications(
  companyId: string,
  userId?: string,
  unreadOnly: boolean = false,
  limit: number = 50
) {
  await connectDB();
  const query: Record<string, unknown> = { companyId };
  if (userId) {
    query.$or = [{ userId }, { userId: { $exists: false } }];
  }
  if (unreadOnly) query.isRead = false;

  return Notification.find(query).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function markNotificationRead(notificationId: string) {
  await connectDB();
  return Notification.findByIdAndUpdate(notificationId, { isRead: true }, { new: true });
}

export async function getUnreadCount(companyId: string, userId?: string): Promise<number> {
  await connectDB();
  const query: Record<string, unknown> = { companyId, isRead: false };
  if (userId) {
    query.$or = [{ userId }, { userId: { $exists: false } }];
  }
  return Notification.countDocuments(query);
}
