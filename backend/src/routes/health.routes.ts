import { Router, type Request, type Response } from "express";
import { isCacheEnabled } from "../lib/cache.js";
import { env } from "../config/env.js";

export const healthRouter: Router = Router();

/**
 * GET /api/health
 *
 * Lightweight liveness probe. Reports only non-sensitive status: never exposes
 * connection strings, keys, or environment values.
 */
healthRouter.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    status: "ok",
    uptime: Math.round(process.uptime()),
    environment: env.NODE_ENV,
    cache: isCacheEnabled() ? "enabled" : "disabled",
    timestamp: new Date().toISOString(),
  });
});
