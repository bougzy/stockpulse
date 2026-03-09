import mongoose, { Schema, Model } from 'mongoose';

export interface IWeeklyReportDoc extends mongoose.Document {
  companyId: mongoose.Types.ObjectId;
  zone: string;
  weekNumber: number;
  year: number;
  dateRangeStart: Date;
  dateRangeEnd: Date;
  preparedBy: mongoose.Types.ObjectId;
  preparedByName: string;
  approvedBy?: mongoose.Types.ObjectId;
  approvedByName?: string;
  status: 'draft' | 'approved' | 'locked';
  supplyEntries: {
    locationId: mongoose.Types.ObjectId;
    locationName: string;
    quantity: number;
    notes?: string;
  }[];
  stock: {
    openingStock: number;
    adjustment: number;
    totalSupplied: number;
    expectedClosingStock: number;
    manualClosingStock?: number;
    totalEmpties: number;
    variance: number;
  };
  customFields: { label: string; value: string }[];
  warnings: string[];
  createdAt: Date;
  updatedAt: Date;
}

const WeeklyReportSchema = new Schema<IWeeklyReportDoc>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    zone: { type: String, required: true },
    weekNumber: { type: Number, required: true },
    year: { type: Number, required: true },
    dateRangeStart: { type: Date, required: true },
    dateRangeEnd: { type: Date, required: true },
    preparedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    preparedByName: { type: String, required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedByName: { type: String },
    status: { type: String, enum: ['draft', 'approved', 'locked'], default: 'draft' },
    supplyEntries: [
      {
        locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
        locationName: { type: String, required: true },
        quantity: { type: Number, required: true, min: 0 },
        notes: { type: String },
      },
    ],
    stock: {
      openingStock: { type: Number, default: 0 },
      adjustment: { type: Number, default: 0 },
      totalSupplied: { type: Number, default: 0 },
      expectedClosingStock: { type: Number, default: 0 },
      manualClosingStock: { type: Number },
      totalEmpties: { type: Number, default: 0 },
      variance: { type: Number, default: 0 },
    },
    customFields: [{ label: String, value: String }],
    warnings: [{ type: String }],
  },
  { timestamps: true }
);

WeeklyReportSchema.index({ companyId: 1, year: 1, weekNumber: 1 });
WeeklyReportSchema.index({ companyId: 1, status: 1 });
WeeklyReportSchema.index({ preparedBy: 1 });

const WeeklyReport: Model<IWeeklyReportDoc> =
  mongoose.models.WeeklyReport ||
  mongoose.model<IWeeklyReportDoc>('WeeklyReport', WeeklyReportSchema);
export default WeeklyReport;
