import { Schema, model, Types, type HydratedDocument } from "mongoose";

export interface HolidayShape {
  dateKey: string;
  name: string;
  academicYear: string;
  createdBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const holidaySchema = new Schema<HolidayShape>(
  {
    dateKey: {
      type: String,
      required: true,
      unique: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    academicYear: { type: String, required: true, trim: true, maxlength: 9, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false },
);

export type HolidayDocument = HydratedDocument<HolidayShape>;

export const Holiday = model<HolidayShape>("Holiday", holidaySchema);
