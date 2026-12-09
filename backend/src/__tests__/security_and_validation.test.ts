import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";

// Provide deterministic test env vars before importing modules that validate constants
process.env.MONGO_URI ??= "mongodb://localhost:27017/url_shortener_test";
process.env.FRONTEND_URL ??= "http://localhost:5173";
process.env.JWT_SECRET ??= "test-jwt-secret-value-at-least-32-chars";
process.env.JWT_REFRESH_SECRET ??= "test-refresh-secret-value-at-least-32-chars";
process.env.CRON_SECRET ??= "test-cron-secret-value";

const { createUrlSchema, updateUrlSchema } = await import("../validations/url_val.js");
const { createUserSchema, loginUserSchema } = await import("../validations/user_val.js");
const { UserModel } = await import("../models/user_model.js");
const { hasValidCronSecretHeader } = await import("../controllers/url_controller.js");
const { encodeBase62, generateShortId } = await import("../utils/shortId.js");
const { buildClickStreamEvent } = await import("../utils/clickTelemetry.js");
const { errorHandler } = await import("../middlewares/errorHandler.js");
const { ExpressError } = await import("../utils/expressError.js");

describe("URL validation schemas", () => {
  it("rejects expiresAt values that would overflow Date", () => {
    const res = createUrlSchema.safeParse({
      originalUrl: "https://example.com",
      expiresAt: 9_000_000_000_000,
    });
    assert.equal(res.success, false);
  });

  it("rejects non-http(s) protocols and reserved aliases", () => {
    assert.equal(
      createUrlSchema.safeParse({ originalUrl: "javascript:alert(1)" }).success,
      false
    );
    assert.equal(
      createUrlSchema.safeParse({ originalUrl: "https://example.com", customAlias: "api" }).success,
      false
    );
  });

  it("accepts valid URLs and bounded expirations", () => {
    const res = createUrlSchema.safeParse({
      originalUrl: "https://example.com/path?a=1",
      expiresAt: 3600,
      customAlias: "launch-2026",
    });
    assert.equal(res.success, true);

    const patchRes = updateUrlSchema.safeParse({ expiresAt: 0 });
    assert.equal(patchRes.success, true);
  });
});

describe("User validation and Mongoose schema alignment", () => {
  it("accepts plus-tag emails, long TLDs, and 80-char names in both Zod and Mongoose", () => {
    const cases = [
      { name: "Alice Smith", email: "Alice+Work@Gmail.com", password: "password123" },
      { name: "Bob Jones", email: "bob@company.tech", password: "password123" },
      { name: "A".repeat(80), email: "carol@example.cloud", password: "password123" },
    ];

    for (const c of cases) {
      const zodRes = createUserSchema.safeParse(c);
      assert.equal(zodRes.success, true, `Zod should accept ${c.email}`);
      if (zodRes.success) {
        assert.equal(zodRes.data.email, c.email.toLowerCase());
      }

      const doc = new UserModel(c);
      const mongooseErr = doc.validateSync();
      assert.equal(mongooseErr, undefined, `Mongoose should accept ${c.email}`);
    }
  });

  it("normalizes login email to lowercase", () => {
    const res = loginUserSchema.safeParse({
      email: "  USER@Example.COM ",
      password: "password123",
    });
    assert.equal(res.success, true);
    if (res.success) {
      assert.equal(res.data.email, "user@example.com");
    }
  });
});

describe("Admin / Cron endpoint authorization", () => {
  it("accepts only exact Bearer CRON_SECRET and rejects user tokens or empty secret", () => {
    assert.equal(hasValidCronSecretHeader("Bearer test-cron-secret-value", "test-cron-secret-value"), true);
    assert.equal(hasValidCronSecretHeader("Bearer wrong-secret", "test-cron-secret-value"), false);
    assert.equal(hasValidCronSecretHeader("Bearer eyJhbGciOiJIUzI1NiJ9.fake.jwt", "test-cron-secret-value"), false);
    assert.equal(hasValidCronSecretHeader("", "test-cron-secret-value"), false);
    assert.equal(hasValidCronSecretHeader("Bearer anything", ""), false);
  });
});

describe("Snowflake & Base62 shortId generation", () => {
  it("encodes 0n to a non-empty Base62 character", () => {
    assert.equal(encodeBase62(0n), "a");
  });

  it("generates 1000 unique non-empty short IDs rapidly", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const id = generateShortId();
      assert.ok(id.length > 0);
      ids.add(id);
    }
    assert.equal(ids.size, 1000);
  });
});

describe("Click telemetry spoofing resistance", () => {
  it("ignores spoofed X-Forwarded-For and X-Country-Code headers outside Vercel", () => {
    const prevVercel = process.env.VERCEL;
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.VERCEL = "0";
    process.env.NODE_ENV = "production";

    try {
      const headers: Record<string, string> = {
        "x-forwarded-for": "8.8.8.8",
        "x-country-code": "US",
        "cf-ipcountry": "DE",
        "user-agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0.0.0",
      };
      const fakeReq = {
        ip: "127.0.0.1",
        socket: { remoteAddress: "127.0.0.1" },
        query: {},
        get: (name: string) => headers[name.toLowerCase()],
      } as unknown as Request;

      const event = buildClickStreamEvent(fakeReq, "abc123", "https://example.com");
      assert.equal(event.country, "Unknown");
      assert.equal(event.isBot, false);
      assert.equal(event.browser, "Chrome");
    } finally {
      process.env.VERCEL = prevVercel;
      process.env.NODE_ENV = prevNodeEnv;
    }
  });
});

describe("Error handler redaction", () => {
  it("exposes ExpressError messages but redacts internal 500 errors", () => {
    const createMockRes = () => {
      const state = { statusCode: 0, body: null as unknown };
      const res = {
        status(code: number) {
          state.statusCode = code;
          return res;
        },
        json(payload: unknown) {
          state.body = payload;
          return res;
        },
      } as unknown as Response;
      return { res, state };
    };

    const fakeReq = { method: "POST", originalUrl: "/api/test" } as Request;

    const r1 = createMockRes();
    errorHandler(new ExpressError("Custom alias already in use", 409), fakeReq, r1.res, () => {});
    assert.equal(r1.state.statusCode, 409);
    assert.deepEqual(r1.state.body, { message: "Custom alias already in use" });

    const r2 = createMockRes();
    errorHandler(new Error("E11000 duplicate key error collection: secret_db.users"), fakeReq, r2.res, () => {});
    assert.equal(r2.state.statusCode, 500);
    assert.deepEqual(r2.state.body, { message: "Internal Server Error" });
  });
});
