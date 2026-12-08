import { Document } from "mongoose";

export interface IUrl extends Document {
  originalUrl: string;
  shortId: string;
  clicks: number;
  userId?: string;
  createdAt: Date;
  expiresAt: Date;
  updatedAt: Date;
  clicksByDate?: Map<string, number> | Record<string, number>;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}
