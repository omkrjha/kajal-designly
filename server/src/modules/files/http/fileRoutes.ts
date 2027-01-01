import { Transform } from "node:stream";
import { type RequestHandler, Router } from "express";
import { z } from "zod";
import { AppError, notFound } from "../../../shared/errors.ts";
import { parse } from "../../../shared/http.ts";
import type { FileRepository } from "../domain/file.ts";

const MOST_MB = 60;
const nameSchema = z.string().trim().min(1).max(150).regex(/^[^/\\\p{Cc}"]+\.(zip|pdf|epub|fig|psd|psb|ai|eps|svg|png|jpg|jpeg|webp|aep|mogrt|mp4|otf|ttf)$/iu, "Use a ZIP, PDF, EPUB or design file with a simple name");

/** Counts while the file arrives, so a huge one is refused before it fills the database. */
function atMost(bytes: number) {
  let size = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      if (size > bytes) done(new AppError(413, `A file can be at most ${MOST_MB} MB. Put larger files somewhere else, and add a PDF with the link.`)); else done(null, chunk);
    },
  });
}

/** /products/:productId/files, for the owner only. Buyers download through their order. */
export const fileRoutes = (files: FileRepository, ownerOnly: RequestHandler) => Router({ mergeParams: true })
  .use(ownerOnly)
  .get("/", async (req, res) => { res.json(await files.list((req.params as { productId: string }).productId)); })
  .post("/", async (req, res) => {
    const limit = atMost(MOST_MB * 1024 * 1024);
    req.on("error", error => limit.destroy(error));
    const name = parse(nameSchema, req.query.name);
    res.status(201).json(await files.add((req.params as { productId: string }).productId, name, req.pipe(limit)));
  })
  .delete("/:id", async (req, res) => {
    if (!await files.remove((req.params as unknown as { productId: string }).productId, String(req.params.id))) throw notFound("file");
    res.status(204).end();
  });
