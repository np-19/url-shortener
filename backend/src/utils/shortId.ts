import { generateSnowflakeId } from "./snowflake.js";

const CHARSET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const BASE = 62n;

export function encodeBase62(value: bigint): string {
  if (value <= 0n) {
    return CHARSET[0];
  }
  let shortUrl = "";
  let remaining = value;
  while (remaining > 0n) {
    shortUrl = CHARSET[Number(remaining % BASE)] + shortUrl;
    remaining /= BASE;
  }
  return shortUrl;
}

export function generateShortId(): string {
  return encodeBase62(generateSnowflakeId());
}
