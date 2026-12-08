import { createHash } from "crypto";
import { UrlModel } from "../models/url_model.js";
import { ExpressError } from "../utils/expressError.js";
import { bloomBits, bloomHashFunctions } from "../config/constants.js";

const BYTE_SIZE = Math.ceil(bloomBits / 8);

let bitArray = Buffer.alloc(BYTE_SIZE, 0);
let loaded = false;
let isHealthy = false;
let loadPromise: Promise<void> | null = null;

// Kirsch-Mitzenmacher double hashing: derive k bit positions from a single SHA-256 digest
const getHashes = (value: string): number[] => {
  const digest = createHash("sha256").update(value).digest();
  const h1 = digest.readUInt32BE(0);
  const h2 = digest.readUInt32BE(4) | 1;
  const positions = new Array<number>(bloomHashFunctions);
  for (let i = 0; i < bloomHashFunctions; i++) {
    positions[i] = ((h1 + i * h2) >>> 0) % bloomBits;
  }
  return positions;
};

const setBloomBits = (shortId: string, target: Buffer = bitArray): void => {
  for (const pos of getHashes(shortId)) {
    target[(pos / 8) | 0] |= 1 << (pos % 8);
  }
};

const loadFromDatabase = async (): Promise<void> => {
  try {
    const rebuilt = Buffer.alloc(BYTE_SIZE, 0);
    const cursor = UrlModel.find({}, { shortId: 1, _id: 0 }).lean().cursor();

    for await (const doc of cursor) {
      if (doc?.shortId) {
        setBloomBits(doc.shortId, rebuilt);
      }
    }

    bitArray = rebuilt;
    isHealthy = true;
    console.log("✓ Bloom filter loaded successfully");
  } catch (err: any) {
    isHealthy = false;
    console.warn("✗ Failed to load bloom filter from database:", err?.message || err);
    throw new ExpressError("Bloom filter load failed", 500);
  }
};

const ensureLoaded = async (): Promise<void> => {
  if (loaded) return;
  if (!loadPromise) {
    loadPromise = loadFromDatabase()
      .then(() => {
        loaded = true;
      })
      .finally(() => {
        loadPromise = null;
      });
  }
  await loadPromise;
};

export const addToBloom = async (shortId: string): Promise<void> => {
  try {
    await ensureLoaded();
    setBloomBits(shortId);
  } catch (err: any) {
    console.warn(`Bloom add failed for ${shortId}:`, err?.message || err);
  }
};

export const mightExistInBloom = async (shortId: string): Promise<boolean> => {
  try {
    await ensureLoaded();
    if (!isHealthy) return true;

    for (const pos of getHashes(shortId)) {
      if (((bitArray[(pos / 8) | 0] >> (pos % 8)) & 1) === 0) {
        return false;
      }
    }
    return true;
  } catch (err: any) {
    console.warn(`Bloom check failed for ${shortId}, defaulting to might-exist:`, err?.message || err);
    return true;
  }
};
