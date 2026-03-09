export type UserRole = 'super_admin' | 'admin' | 'manager' | 'data_entry' | 'auditor';

export type ReportStatus = 'draft' | 'approved' | 'locked';

export type NotificationType = 'low_stock' | 'missing_report' | 'mismatch' | 'approval_pending' | 'abnormal_trend';

export interface IUser {
  _id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  companyId: string;
  isActive: boolean;
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICompany {
  _id: string;
  name: string;
  logo?: string;
  zones: string[];
  settings: {
    lowStockThreshold: number;
    varianceThreshold: number;
    spikePercentage: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface ILocation {
  _id: string;
  name: string;
  zone: string;
  companyId: string;
  isActive: boolean;
  createdAt: Date;
}

export interface ISupplyEntry {
  locationId: string;
  locationName: string;
  quantity: number;
  notes?: string;
}

export interface IStockSection {
  openingStock: number;
  adjustment: number;
  totalSupplied: number;
  expectedClosingStock: number;
  manualClosingStock?: number;
  totalEmpties: number;
  variance: number;
}

export interface IWeeklyReport {
  _id: string;
  companyId: string;
  zone: string;
  weekNumber: number;
  year: number;
  dateRangeStart: string;
  dateRangeEnd: string;
  preparedBy: string;
  preparedByName: string;
  approvedBy?: string;
  approvedByName?: string;
  status: ReportStatus;
  supplyEntries: ISupplyEntry[];
  stock: IStockSection;
  customFields: { label: string; value: string }[];
  warnings: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IInventoryLedger {
  _id: string;
  companyId: string;
  zone: string;
  weekNumber: number;
  year: number;
  reportId: string;
  openingStock: number;
  adjustment: number;
  totalSupplied: number;
  closingStock: number;
  empties: number;
  variance: number;
  createdAt: Date;
}

export interface IAuditLog {
  _id: string;
  companyId: string;
  userId: string;
  userName: string;
  action: string;
  entity: string;
  entityId: string;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  timestamp: Date;
}

export interface INotification {
  _id: string;
  companyId: string;
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface ISettings {
  _id: string;
  companyId: string;
  companyName: string;
  logo?: string;
  zones: string[];
  lowStockThreshold: number;
  varianceThreshold: number;
  spikePercentage: number;
  notificationEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DashboardStats {
  totalStock: number;
  totalSupplied: number;
  activeLocations: number;
  varianceAlerts: number;
  recentReports: IWeeklyReport[];
  weeklyTrend: { week: number; supplied: number; stock: number }[];
}

export interface ValidationWarning {
  type: 'error' | 'warning' | 'info';
  message: string;
  field?: string;
}
