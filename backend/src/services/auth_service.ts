import { createUserDB, findUserByEmailDB, findUserByIdDB } from "../dao/user_dao.js";
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from "../utils/jwt.js";
import { ExpressError } from "../utils/expressError.js";
import type { AuthResponse } from "../types/auth_types.js";
import type { IUser } from "../types/mongo_types.js";

const buildAuthResponse = (user: IUser): AuthResponse => {
  const id = String(user._id);
  return {
    accessToken: generateAccessToken(id, user.email),
    refreshToken: generateRefreshToken(id),
    user: { id, name: user.name, email: user.email },
  };
};

export const registerUser = async (
  name: string,
  email: string,
  password: string
): Promise<AuthResponse> => buildAuthResponse(await createUserDB(name, email, password));

export const loginUser = async (
  email: string,
  password: string
): Promise<AuthResponse> => {
  const user = await findUserByEmailDB(email);
  if (!user || !(await user.comparePassword(password))) {
    throw new ExpressError("Invalid email or password", 401);
  }
  return buildAuthResponse(user);
};

export const refreshUserToken = async (
  refreshToken: string
): Promise<{ accessToken: string }> => {
  if (!refreshToken) {
    throw new ExpressError("Refresh token required", 400);
  }

  let decoded: { userId: string };
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new ExpressError("Invalid or expired refresh token", 401);
  }

  const user = await findUserByIdDB(decoded.userId);
  if (!user) {
    throw new ExpressError("User not found", 401);
  }

  return { accessToken: generateAccessToken(String(user._id), user.email) };
};
