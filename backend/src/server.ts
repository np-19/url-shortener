import express from "express";
import cors from "cors";
import { port, frontendUrl } from "./config/constants.js";
import { connectDB } from "./config/mongo.js";
import { connectRedis, disconnectRedis } from "./config/redis.js";
import urlRoutes from "./routes/url_routes.js";
import authRoutes from "./routes/auth_routes.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { authRateLimiterMiddleware, rateLimiterMiddleware } from "./middlewares/rateLimiter.js";
import { wrapAsync } from "./utils/wrapAsync.js";
import { redirectUrlController } from "./controllers/url_controller.js";
import { performanceLogger } from "./middlewares/performace.logger.js";
import {
  startAnalyticsStreamWorker,
  stopAnalyticsStreamWorker,
} from "./services/analytics_stream_service.js";
import {
  initCuckooFilter,
  startCuckooRebuildScheduler,
  stopCuckooRebuildScheduler,
} from "./services/cuckoo_service.js";
import { runInBackground } from "./utils/background.js";

const app = express();

// Hide framework fingerprint and trust first proxy hop (Vercel / Nginx / Docker)
app.disable("x-powered-by");
app.set("trust proxy", 1);

// ==================== Middlewares ====================

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const isLocalFrontend = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(frontendUrl);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === frontendUrl) {
        return callback(null, true);
      }
      if (isLocalFrontend && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    exposedHeaders: [
      "X-RateLimit-Limit",
      "X-RateLimit-Remaining",
      "X-RateLimit-Reset",
      "Retry-After",
    ],
    optionsSuccessStatus: 200,
  })
);

let initializationPromise: Promise<void> | null = null;

const initializeDependencies = (): Promise<void> => {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      await Promise.all([connectDB(), connectRedis()]);
      console.log("MongoDB and Redis initialized");
      runInBackground(
        () => initCuckooFilter().then(() => startCuckooRebuildScheduler()),
        "cuckoo-init"
      );
      startAnalyticsStreamWorker();
    })().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
};

app.use(async (_req, _res, next) => {
  try {
    await initializeDependencies();
    next();
  } catch (error) {
    next(error);
  }
});

app.use(wrapAsync(rateLimiterMiddleware));
app.use(performanceLogger);

// ==================== Routes ====================

app.use("/api/auth", wrapAsync(authRateLimiterMiddleware), authRoutes);
app.use("/api", urlRoutes);

app.get("/", (_req, res) => {
  res.redirect(302, frontendUrl);
});

app.get("/:shortId", wrapAsync(redirectUrlController));

app.use((_req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(errorHandler);

// ==================== Startup ====================

const startServer = async () => {
  try {
    await initializeDependencies();
    const server = app.listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
    });

    const gracefulShutdown = async (signal: string) => {
      console.log(`${signal} received, flushing pending analytics stream events...`);
      try {
        stopCuckooRebuildScheduler();
        await stopAnalyticsStreamWorker();
        await disconnectRedis();
      } catch (err) {
        console.error("Error during graceful shutdown:", err);
      } finally {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 3000).unref();
      }
    };

    process.once("SIGINT", () => void gracefulShutdown("SIGINT"));
    process.once("SIGTERM", () => void gracefulShutdown("SIGTERM"));
  } catch (err) {
    console.error("Failed to start server");
    console.error(err);
    process.exit(1);
  }
};

if (process.env.VERCEL !== "1") {
  startServer();
}

export default app;
