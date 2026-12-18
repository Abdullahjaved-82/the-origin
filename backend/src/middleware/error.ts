import type { NextFunction, Request, Response } from "express";
import { isProduction } from "../config/env.js";

/**
 * Operational error with an HTTP status. Anything thrown that is not an
 * AppError is treated as an unexpected 500 and its message is hidden in
 * production.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown): AppError {
    return new AppError(400, "BAD_REQUEST", message, details);
  }

  static notFound(message = "Resource not found"): AppError {
    return new AppError(404, "NOT_FOUND", message);
  }

  static conflict(message = "The resource already exists"): AppError {
    return new AppError(409, "CONFLICT", message);
  }

  static upstream(message = "Upstream service unavailable"): AppError {
    return new AppError(502, "UPSTREAM_ERROR", message);
  }
}

/** Wraps async handlers so rejected promises reach the error middleware. */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, next).catch(next);
  };
}

/** 404 for unmatched routes. */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `No route matches ${req.method} ${req.path}`,
    },
  });
}

/** Centralised error handler. Must be registered last. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    });
    return;
  }

  // Parser errors may contain the submitted body, and pg errors may contain PII.
  const status = (error as { status?: number })?.status;
  if (status === 400 || status === 413 || status === 415) {
    res.status(status).json({ error: { code: "BAD_REQUEST", message: "Invalid request body." } });
    return;
  }
  console.error("[error] Unhandled request failure", (error as Error)?.name);

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: isProduction
        ? "An unexpected error occurred."
        : (error as Error)?.message ?? "An unexpected error occurred.",
    },
  });
}
