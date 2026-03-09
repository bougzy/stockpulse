import mongoose, { Schema, Model } from 'mongoose';

export interface ISettingsDoc extends mongoose.Document {
  companyId: mongoose.Types.ObjectId;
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

const SettingsSchema = new Schema<ISettingsDoc>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, unique: true },
    companyName: { type: String, required: true },
    logo: { type: String },
    zones: [{ type: String }],
    lowStockThreshold: { type: Number, default: 50 },
    varianceThreshold: { type: Number, default: 10 },
    spikePercentage: { type: Number, default: 30 },
    notificationEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Settings: Model<ISettingsDoc> =
  mongoose.models.Settings || mongoose.model<ISettingsDoc>('Settings', SettingsSchema);
export default Settings;
