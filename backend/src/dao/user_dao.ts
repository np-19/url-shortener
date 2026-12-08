import { UserModel } from "../models/user_model.js";
import type { IUser } from "../types/mongo_types.js";

export const createUserDB = async (
  name: string,
  email: string,
  password: string
): Promise<IUser> => {
  const existingUser = await UserModel.findOne({ email });
  if (existingUser) {
    throw new Error("User with this email already exists");
  }

  const user = new UserModel({ name, email, password });
  return await user.save();
};

export const findUserByEmailDB = async (email: string): Promise<IUser | null> => {
  return await UserModel.findOne({ email }).select("+password");
};

export const isEmailInUseDB = async (email: string): Promise<boolean> => {
  const user = await UserModel.exists({ email });
  return user !== null;
};

export const findUserByIdDB = async (userId: string): Promise<IUser | null> => {
  return await UserModel.findById(userId);
};
