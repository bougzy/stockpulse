import mongoose, { Schema, Model } from 'mongoose';

export interface IUserDoc extends mongoose.Document {
  name: string;
  email: string;
  password: string;
  role: 'super_admin' | 'admin' | 'manager' | 'data_entry' | 'auditor';
  companyId: mongoose.Types.ObjectId;
  isActive: boolean;
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUserDoc>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['super_admin', 'admin', 'manager', 'data_entry', 'auditor'],
      default: 'data_entry',
    },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    isActive: { type: Boolean, default: true },
    lastLogin: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ email: 1 });
UserSchema.index({ companyId: 1, role: 1 });

const User: Model<IUserDoc> = mongoose.models.User || mongoose.model<IUserDoc>('User', UserSchema);
export default User;
