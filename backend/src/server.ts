import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { initCache, closeCache } from "./lib/cache.js";
import { closeDatabase, isDatabaseConfigured } from "./lib/db.js";
import { cleanImages } from "./lib/imageUploads.js";
import { configuration } from "./email/resend.js";
import { startMail } from "./email/worker.js";

/**
 * Server bootstrap.
 *
 * Startup order matters: environment is validated at import time (fails fast),
 * then the cache is initialised, then the HTTP listener is bound.
 */
function start(): void {
  initCache();

  if (!isDatabaseConfigured()) {
    console.warn(
      "[server] DATABASE_URL not set — admin product and inventory routes will report 503."
    );
  }

  const app = createApp();
  const stopMail = isDatabaseConfigured() && env.NODE_ENV === "production"
    ? startMail(configuration(env)) : undefined;
  const cleanup = setInterval(() => {
    if (isDatabaseConfigured()) {
      void cleanImages(true).catch(() => console.warn("[images] Website cleanup postponed."));
      void cleanImages().catch(() => console.warn("[images] Cleanup postponed."));
    }
  }, 5 * 60_000).unref();
  const server = app.listen(env.PORT, "0.0.0.0", () => {
    console.info(
      `[server] The Origin API listening on 0.0.0.0:${env.PORT} (${env.NODE_ENV}).`
    );
  });

  const shutdown = (signal: string): void => {
    clearInterval(cleanup);
    const drained = stopMail?.();
    console.info(`[server] ${signal} received — shutting down.`);

    server.close(() => {
      void Promise.all([closeCache(), Promise.resolve(drained).then(closeDatabase)]).finally(() => process.exit(0));
    });

    // Force-exit if connections do not drain in time.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  process.on("unhandledRejection", (reason) => {
    console.error("[server] Unhandled promise rejection:", reason);
  });

  process.on("uncaughtException", (error) => {
    console.error("[server] Uncaught exception:", error);
    shutdown("uncaughtException");
  });
}

start();
