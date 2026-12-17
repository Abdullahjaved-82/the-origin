import { Router } from "express";
import { requireAdmin } from "../middleware/admin.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);
adminRouter.get("/me", (_req, res) => {
  res.json({ data: res.locals.admin });
});
