import { config as loadEnv } from "dotenv";
import { z } from "zod";

// Load .env from the backend directory before validating anything.
if (process.env.NODE_ENV !== "test") loadEnv();

/**
 * Environment validation.
 *
 * The process fails fast at startup rather than surfacing a confusing runtime
 * error on the first request. No secret value is ever logged.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3001),

  SUPABASE_URL: z.string().url(),
  /**
   * Publishable (anon) key. The public product endpoints read only
   * `is_available` rows, which the existing RLS policies already permit for
   * this key. The service-role key is deliberately NOT used here: it would
   * bypass RLS, and these endpoints have no need for that privilege.
   */
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),

  // A missing or malformed allowlist entry disables only the admin routes.
  ADMIN_USER_ID: z.string().trim().toLowerCase().pipe(z.uuid()).optional().catch(undefined),

  /**
   * Least-privilege Postgres login for the private `origin_store` schema.
   *
   * Checkout and admin routes use it through the
   * `origin_backend` group role created by 003_backend_access.sql. It is
   * optional so the public storefront keeps working without it; the admin
   * product routes report themselves unavailable until it is configured.
   * Must include `sslmode=verify-full` in every deployed environment.
   */
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((value) => /^postgres(ql)?:\/\//.test(value), "Must be a PostgreSQL URL")
    .optional(),
  SUPABASE_DB_CA_CERT: z.string().trim().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().trim().optional(),

  // Delivery configuration is checked independently of checkout availability.
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_REPLY_TO: z.string().optional(),
  ADMIN_NOTIFICATION_EMAIL: z.string().optional(),

  /** Optional in development; required in production (enforced below). */
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),

  /** Primary allowed frontend origin (e.g. Render/Vercel deployment URL). */
  FRONTEND_URL: z.string().url().optional(),

  /** Optional comma-separated list of additional allowed browser origins. */
  CORS_ORIGINS: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function collectCorsOrigins(frontendUrl?: string, extraOrigins?: string): string[] {
  const raw = [
    ...(frontendUrl ? [frontendUrl] : []),
    ...(extraOrigins ? extraOrigins.split(",") : []),
  ];
  return Array.from(new Set(raw.map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean)));
}

function parseEnv(): Env {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");

    // Deliberately prints field names and reasons only, never values.
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  const parsed = result.data;

  // Reject partial Upstash credentials in any environment.
  if (
    (parsed.UPSTASH_REDIS_REST_URL && !parsed.UPSTASH_REDIS_REST_TOKEN) ||
    (!parsed.UPSTASH_REDIS_REST_URL && parsed.UPSTASH_REDIS_REST_TOKEN)
  ) {
    throw new Error(
      "Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set together."
    );
  }

  // Never silently bypass Redis in production.
  if (
    parsed.NODE_ENV === "production" &&
    (!parsed.UPSTASH_REDIS_REST_URL || !parsed.UPSTASH_REDIS_REST_TOKEN)
  ) {
    throw new Error(
      "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required when NODE_ENV=production. Refusing to start with caching disabled."
    );
  }

  // Require an explicit frontend/CORS origin in production.
  if (
    parsed.NODE_ENV === "production" &&
    collectCorsOrigins(parsed.FRONTEND_URL, parsed.CORS_ORIGINS).length === 0
  ) {
    throw new Error(
      "FRONTEND_URL (or CORS_ORIGINS) is required when NODE_ENV=production."
    );
  }

  return parsed;
}

export const env: Env = parseEnv();

export const isProduction = env.NODE_ENV === "production";

export const corsOrigins: string[] = collectCorsOrigins(
  env.FRONTEND_URL,
  env.CORS_ORIGINS
);
