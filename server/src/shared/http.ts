import { explainErrors } from "@kajal/content";
import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { AppError } from "./errors.ts";

/** Checks untrusted input against a schema, or answers 422 with readable problems. */
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError(422, ...explainErrors(result.error));
  return result.data;
}

/**
 * Browsers say which page a request came from. A change may only come from our own site,
 * so another site can't use an owner's open session.
 */
export function ownSiteOnly(siteUrl: string): RequestHandler {
  const allowed = siteUrl ? new URL(siteUrl).host : null;
  return (req, _res, next) => {
    const origin = req.get("origin");
    if (req.method === "GET" || req.method === "HEAD" || !origin) return next();
    const from = URL.canParse(origin) ? new URL(origin).host : null;
    if (from && (from === req.get("host") || from === allowed)) return next();
    throw new AppError(403, "This request came from another website.");
  };
}

const isDatabaseDown = (error: unknown) =>
  mongoose.connection.readyState !== mongoose.ConnectionStates.connected
  || (error instanceof Error && /^Mongo(ose)?(Network|ServerSelection)/.test(error.name));

// Express recognises an error handler by its four parameters
export const answerErrors: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  void _next;
  if (error instanceof AppError) return void res.status(error.status).json({ problems: error.problems });
  // Thrown by the body parser for broken JSON or a file that is too large
  const status = (error as { status?: unknown }).status;
  if (status === 413) return void res.status(413).json({ problems: ["This is too large to save."] });
  if (status === 404) return void res.status(404).json({ problems: ["There is nothing at this address."] });
  if (status === 400) return void res.status(400).json({ problems: ["The server couldn’t read this request."] });
  console.error(error);
  if (isDatabaseDown(error)) return void res.status(503).json({ problems: ["The database is not connected."] });
  res.status(500).json({ problems: ["Something went wrong on the server."] });
};
