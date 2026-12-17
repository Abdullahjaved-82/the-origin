import { env } from "../config/env.js";
import { supabase } from "../lib/supabase.js";
import { AppError, asyncHandler } from "./error.js";

function unavailable() {
  return new AppError(503, "ADMIN_UNAVAILABLE", "Admin access is unavailable.");
}

export const requireAdmin = asyncHandler(async (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const unauthorized = () => {
    res.set("WWW-Authenticate", "Bearer");
    return new AppError(401, "UNAUTHORIZED", "A valid access token is required.");
  };

  const headers = req.headersDistinct.authorization;
  if (headers?.length !== 1) throw unauthorized();
  const token = /^Bearer +([\w.-]+)$/i.exec(headers[0] ?? "")?.[1];
  if (!token) throw unauthorized();
  if (!env.ADMIN_USER_ID) throw unavailable();

  // Verify against this project's Auth service. Neither JWT payloads decoded
  // locally nor user-editable metadata are proof of identity or admin access.
  const { data, error } = await supabase.auth.getUser(token).catch(() => {
    throw unavailable();
  });
  if (error && (!error.status || error.status >= 500 || error.status === 429)) {
    throw unavailable();
  }
  if (error || !data.user?.id) throw unauthorized();
  if (data.user.id !== env.ADMIN_USER_ID) {
    throw new AppError(403, "FORBIDDEN", "Admin access is required.");
  }

  res.locals.admin = { email: data.user.email ?? null };
  next();
});
