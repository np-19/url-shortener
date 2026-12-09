import type { Request, Response, NextFunction } from "express";
import type { IExpressError } from "../types/error_types.js";
import { ExpressError } from "../utils/expressError.js";

export const errorHandler = (
  err: IExpressError | Error,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const statusCode: number =
    "statusCode" in err && typeof err.statusCode === "number"
      ? err.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error(`[${req.method} ${req.originalUrl}] Internal error:`, err);
  }

  const isClientSafe = err instanceof ExpressError || statusCode < 500;
  const message: string = isClientSafe
    ? err.message || "Request failed"
    : "Internal Server Error";

  res.status(statusCode).json({ message });
};
