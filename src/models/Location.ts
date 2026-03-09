import mongoose, { Schema, Model } from 'mongoose';

export interface ILocationDoc extends mongoose.Document {
  name: string;
  zone: string;
  companyId: mongoose.Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
}

const LocationSchema = new Schema<ILocationDoc>(
  {
    name: { type: String, required: true, trim: true },
    zone: { type: String, required: true, trim: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

LocationSchema.index({ companyId: 1, zone: 1 });
LocationSchema.index({ companyId: 1, isActive: 1 });

const Location: Model<ILocationDoc> =
  mongoose.models.Location || mongoose.model<ILocationDoc>('Location', LocationSchema);
export default Location;
