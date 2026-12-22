import { Router } from "express";
import { AppError, asyncHandler } from "../middleware/error.js";
import { env } from "../config/env.js";
import { checkoutLimit } from "../lib/cache.js";
import { editor, policy, saveSection, website } from "../lib/website.js";

export const publicWebsite: Router = Router();
export const adminWebsite: Router = Router();
// Storefront calls share Vercel egress IPs. Use a generous, bounded local
// read limit without adding an extra network round trip to every render.
const reads = new Map<string, number>();
let resetAt = 0;
publicWebsite.use((req, res, next) => {
  if (Date.now() >= resetAt) {
    reads.clear();
    resetAt = Date.now() + 60_000;
  }
  const identity = reads.size < 10_000 ? (req.ip ?? "unknown") : "overflow";
  const count = (reads.get(identity) ?? 0) + 1;
  reads.set(identity, count);
  if (count > 1200) return next(new AppError(429, "RATE_LIMIT", "Please try again in a minute."));
  res.set("Cache-Control", "no-store");
  next();
});
publicWebsite.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ data: await website() });
  }),
);
publicWebsite.get(
  "/policies/:slug",
  asyncHandler(async (req, res) => {
    res.json({ data: await policy(String(req.params.slug)) });
  }),
);

// Mounted only after requireAdmin. Limit writes by verified identity across replicas.
adminWebsite.use(
  asyncHandler(async (req, _res, next) => {
    if (req.method !== "GET") await checkoutLimit("website", env.ADMIN_USER_ID!, 60);
    next();
  }),
);
adminWebsite.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json({ data: await editor() });
  }),
);
adminWebsite.patch(
  "/:section",
  asyncHandler(async (req, res) => {
    res.json({ data: await saveSection(String(req.params.section), req.body) });
  }),
);
