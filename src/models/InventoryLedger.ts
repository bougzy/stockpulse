import mongoose, { Schema, Model } from 'mongoose';

export interface IInventoryLedgerDoc extends mongoose.Document {
  companyId: mongoose.Types.ObjectId;
  zone: string;
  weekNumber: number;
  year: number;
  reportId: mongoose.Types.ObjectId;
  openingStock: number;
  adjustment: number;
  totalSupplied: number;
  closingStock: number;
  empties: number;
  variance: number;
  createdAt: Date;
}

const InventoryLedgerSchema = new Schema<IInventoryLedgerDoc>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    zone: { type: String, required: true },
    weekNumber: { type: Number, required: true },
    year: { type: Number, required: true },
    reportId: { type: Schema.Types.ObjectId, ref: 'WeeklyReport', required: true },
    openingStock: { type: Number, required: true },
    adjustment: { type: Number, default: 0 },
    totalSupplied: { type: Number, required: true },
    closingStock: { type: Number, required: true },
    empties: { type: Number, default: 0 },
    variance: { type: Number, default: 0 },
  },
  { timestamps: true }
);

InventoryLedgerSchema.index({ companyId: 1, year: 1, weekNumber: 1 });
InventoryLedgerSchema.index({ reportId: 1 });

const InventoryLedger: Model<IInventoryLedgerDoc> =
  mongoose.models.InventoryLedger ||
  mongoose.model<IInventoryLedgerDoc>('InventoryLedger', InventoryLedgerSchema);
export default InventoryLedger;
