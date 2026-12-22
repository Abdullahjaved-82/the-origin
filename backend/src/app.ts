import express, { type Express } from "express";
import {publicWebsite} from "./routes/website.routes.js";
import helmet from "helmet";
import cors, { type CorsOptions } from "cors";
import { corsOrigins, isProduction } from "./config/env.js";
import { healthRouter } from "./routes/health.routes.js";
import { productsRouter } from "./routes/products.routes.js";
import { adminRouter } from "./routes/admin.routes.js";
import { checkoutRouter } from "./routes/orders.routes.js";
import { AppError, errorHandler, notFoundHandler } from "./middleware/error.js";

/**
 * Builds the Express application.
 *
 * Kept separate from server.ts so the app can be imported by future tests
 * without binding a port.
 */
export function createApp(): Express {
  const app = express();

  // Trust the first proxy hop (required for correct client IPs behind a host).
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      // This service returns JSON only; a restrictive default CSP is safe.
      contentSecurityPolicy: isProduction
        ? { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }
        : false,
      crossOriginResourcePolicy: { policy: "same-site" },
    })
  );

  const corsOptions: CorsOptions = {
    origin(origin, callback) {
      // Allow same-origin/server-to-server requests that send no Origin header.
      if (!origin) return callback(null, true);
      if (corsOrigins.includes(origin)) return callback(null, true);
      return callback(new AppError(403, "ORIGIN_DENIED", "Origin not allowed."));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
    maxAge: 600,
  };

  // `cors()` already answers preflight OPTIONS requests.
  app.use(cors(corsOptions));

  app.use(express.json({ limit: "100kb" }));

  // Routes
  app.use("/api", healthRouter);
  app.use("/api", productsRouter);
  app.use("/api/checkout", checkoutRouter);
  app.use("/api/website",publicWebsite);
  app.use("/api/admin", adminRouter);

  // 404 then centralised error handling (must be last).
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
