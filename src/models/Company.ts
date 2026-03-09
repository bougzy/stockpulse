import mongoose, { Schema, Model } from 'mongoose';

export interface ICompanyDoc extends mongoose.Document {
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

const CompanySchema = new Schema<ICompanyDoc>(
  {
    name: { type: String, required: true, trim: true },
    logo: { type: String },
    zones: [{ type: String, trim: true }],
    settings: {
      lowStockThreshold: { type: Number, default: 50 },
      varianceThreshold: { type: Number, default: 10 },
      spikePercentage: { type: Number, default: 30 },
    },
  },
  { timestamps: true }
);

const Company: Model<ICompanyDoc> =
  mongoose.models.Company || mongoose.model<ICompanyDoc>('Company', CompanySchema);
export default Company;
