import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { env } from "../config/env.js";

/**
 * Postgres client for the private `origin_store` schema and the catalogue
 * columns the storefront cannot see (stock, sku, discount, publication state).
 *
 * This is a separate connection from the Supabase client in ./supabase.ts:
 *  - Supabase uses the publishable key and stays inside RLS for public reads.
 *  - This pool uses the least-privilege `origin_api` login from
 *    003_backend_access.sql, which is why it can write catalogue rows but
 *    can read selected order fields after 006, but cannot delete products
 *    or set `stock` directly.
 *
 * The pool is created lazily so the process starts (and the storefront works)
 * even when DATABASE_URL is absent. Nothing here is ever sent to a browser.
 */

let pool: Pool | null = null;

/** True when a database URL is configured. Routes report 503 when it is not. */
export function isDatabaseConfigured(): boolean {
  return Boolean(env.DATABASE_URL);
}

function getPool(): Pool {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (!pool) {
    // pg parses URL SSL parameters after pool options, replacing the CA.
    // Consume verify-full here and supply one explicit TLS configuration.
    const url = new URL(env.DATABASE_URL);
    const modes = url.searchParams.getAll("sslmode");
    url.searchParams.delete("sslmode");
    if (
      !url.hostname ||
      modes.some((mode) => mode !== "verify-full") ||
      [...url.searchParams.keys()].some((key) => /^ssl|^host$/i.test(key))
    ) {
      throw new Error("Use a PostgreSQL hostname and sslmode=verify-full only for TLS.");
    }
    const ca = env.SUPABASE_DB_CA_CERT?.replace(/\\n/g, "\n");
    pool = new Pool({
      connectionString: url.toString(),
      ssl: { rejectUnauthorized: true, ...(ca && { ca }) },
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      // Never let a runaway admin query hold a connection open indefinitely.
      statement_timeout: 15_000,
      query_timeout: 15_000,
      application_name: "the-origin-api",
    });

    // A pooled connection can fail while idle; log without leaking the DSN.
    pool.on("error", (error) => {
      console.error(`[db] idle client error: ${error.message}`);
    });
  }

  return pool;
}

/** Run a single parameterised query. Always use $1 placeholders, never string interpolation. */
export async function query<T extends QueryResultRow>(
  text: string,
  values: readonly unknown[] = []
): Promise<T[]> {
  const result = await getPool().query<T>(text, values as unknown[]);
  return result.rows;
}

/** Run a single parameterised query expecting zero or one row. */
export async function queryOne<T extends QueryResultRow>(
  text: string,
  values: readonly unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(text, values);
  return rows[0] ?? null;
}

/**
 * Run several statements inside one transaction, rolling back on any error.
 * Used where a product write and its history entry must agree.
 */
export async function withTransaction<T>(
  work: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch (rollbackError) {
      console.error(`[db] rollback failed: ${(rollbackError as Error).message}`);
    }
    throw error;
  } finally {
    client.release();
  }
}

/** Close the pool during shutdown. Safe to call when it was never opened. */
export async function closeDatabase(): Promise<void> {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end().catch((error: Error) => {
    console.error(`[db] pool shutdown failed: ${error.message}`);
  });
}

/**
 * Postgres error codes this API reacts to explicitly.
 * https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
export const pgErrorCodes = {
  uniqueViolation: "23505",
  checkViolation: "23514",
  foreignKeyViolation: "23503",
  insufficientPrivilege: "42501",
} as const;

/** True when an unknown thrown value is a Postgres error with the given code. */
export function hasPgCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === code
  );
}
