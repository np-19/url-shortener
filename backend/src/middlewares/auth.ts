import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt.js";
import { ExpressError } from "../utils/expressError.js";

export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new ExpressError("No token provided", 401));
  }

  try {
    req.user = verifyAccessToken(authHeader.split(" ")[1]);
    next();
  } catch {
    next(new ExpressError("Invalid or expired token", 401));
  }
};

export const optionalAuth = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      req.user = verifyAccessToken(authHeader.split(" ")[1]);
    } catch {
      // Ignore invalid optional tokens
    }
  }
  next();
};
