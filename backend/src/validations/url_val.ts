import { z } from "zod";
import { VALIDATION_RULES } from "./constants.js";
import { isReservedEndpoint } from "../utils/reservedEndpoints.js";

const destinationUrlSchema = z
  .string()
  .trim()
  .url("Invalid URL format")
  .refine((val) => {
    try {
      const parsed = new URL(val);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Only http:// and https:// URLs are allowed");

const customAliasSchema = z
  .string()
  .trim()
  .min(VALIDATION_RULES.customAlias.minLength, "Custom alias must be at least 2 characters long")
  .max(VALIDATION_RULES.customAlias.maxLength, "Custom alias cannot exceed 50 characters")
  .regex(VALIDATION_RULES.customAlias.pattern, "Custom alias can only contain letters, numbers, and hyphens")
  .refine(
    (alias) => !isReservedEndpoint(alias),
    "This alias is reserved and cannot be used"
  );

const expiresAtSecondsSchema = z.coerce
  .number()
  .int("Expiration time must be a whole number in seconds")
  .min(VALIDATION_RULES.expiresAtSeconds.min, "Expiration time must be a non-negative number")
  .max(VALIDATION_RULES.expiresAtSeconds.max, "Expiration time cannot exceed 10 years");

export const createUrlSchema = z
  .object({
    originalUrl: destinationUrlSchema,
    expiresAt: expiresAtSecondsSchema.default(0),
    customAlias: customAliasSchema.optional(),
  })
  .strict();

export const updateUrlSchema = z
  .object({
    originalUrl: destinationUrlSchema.optional(),
    expiresAt: expiresAtSecondsSchema.optional(),
  })
  .strict()
  .refine(
    (data) => data.originalUrl !== undefined || data.expiresAt !== undefined,
    "At least one field (originalUrl or expiresAt) must be provided"
  );

export type CreateUrlInput = z.infer<typeof createUrlSchema>;
export type UpdateUrlInput = z.infer<typeof updateUrlSchema>;
