import { generateSnowflakeId } from "./snowflake.js";

const CHARSET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const BASE = 62n;

export function generateShortId(): string {
  let shortUrl = "";
  let snowflakeId = generateSnowflakeId();
  while (snowflakeId > 0n) {
    shortUrl = CHARSET[Number(snowflakeId % BASE)] + shortUrl;
    snowflakeId /= BASE;
  }
  return shortUrl;
}
